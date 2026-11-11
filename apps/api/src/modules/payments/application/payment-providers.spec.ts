import { describe, expect, it, vi } from 'vitest';

import type { KhaltiApi } from '../infrastructure/khalti-api.js';
import { KhaltiPayments } from '../infrastructure/khalti-payments.js';
import type { PaymentAccountsRepository } from '../infrastructure/payment-accounts.repository.js';
import type { StripeApi } from '../infrastructure/stripe-api.js';
import { StripePayments } from '../infrastructure/stripe-payments.js';

import { PaymentProviders } from './payment-providers.js';

const ACTIVE = {
  organizationId: 'org-1',
  stripeAccountId: 'acct_1',
  chargesEnabled: true,
  payoutsEnabled: true,
  detailsDue: false,
  walletDomain: null,
  disconnectedAt: null,
};

/** Stripe over an organisation whose account is `account`, and Khalti, set up or not. */
function providers(account: typeof ACTIVE | null = ACTIVE, isKhaltiSetUp = true) {
  const findByOrganization = vi.fn().mockResolvedValue(account);
  const accounts = { findByOrganization } as unknown as PaymentAccountsRepository;
  const stripe = new StripePayments({} as StripeApi, accounts);
  const khalti = new KhaltiPayments({ isConfigured: isKhaltiSetUp } as KhaltiApi);

  return { all: new PaymentProviders(stripe, khalti), stripe, khalti, findByOrganization };
}

describe('PaymentProviders', () => {
  it('sells pounds and Australian dollars through Stripe', () => {
    const { all, stripe } = providers();

    expect(all.forCurrency('GBP')).toBe(stripe);
    expect(all.forCurrency('AUD')).toBe(stripe);
  });

  it('sells rupees through Khalti', () => {
    const { all, khalti } = providers();

    expect(all.forCurrency('NPR')).toBe(khalti);
  });

  it('finds the provider a stored payment names', () => {
    const { all, stripe } = providers();

    expect(all.get('STRIPE')).toBe(stripe);
  });

  it('can charge an organisation only through an active account', async () => {
    await expect(providers().all.canCharge('org-1', 'GBP')).resolves.toBe(true);
    await expect(
      providers({ ...ACTIVE, payoutsEnabled: false }).all.canCharge('org-1', 'GBP'),
    ).resolves.toBe(false);
    await expect(providers(null).all.canCharge('org-1', 'GBP')).resolves.toBe(false);
  });

  it('charges rupees only where Khalti is set up, with Mela as the payee', async () => {
    const { all, findByOrganization } = providers();

    await expect(all.canCharge('org-1', 'NPR')).resolves.toBe(true);
    await expect(providers(ACTIVE, false).all.canCharge('org-1', 'NPR')).resolves.toBe(false);
    expect(findByOrganization).not.toHaveBeenCalled();
  });
});
