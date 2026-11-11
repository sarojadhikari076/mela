import { describe, expect, it, vi } from 'vitest';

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

/** Stripe as the only provider, over an organisation whose account is `account`. */
function providers(account: typeof ACTIVE | null = ACTIVE) {
  const findByOrganization = vi.fn().mockResolvedValue(account);
  const accounts = { findByOrganization } as unknown as PaymentAccountsRepository;
  const stripe = new StripePayments({} as StripeApi, accounts);

  return { all: new PaymentProviders(stripe), stripe, findByOrganization };
}

describe('PaymentProviders', () => {
  it('sells pounds and Australian dollars through Stripe', () => {
    const { all, stripe } = providers();

    expect(all.forCurrency('GBP')).toBe(stripe);
    expect(all.forCurrency('AUD')).toBe(stripe);
  });

  it('has nobody to sell rupees through until Nepal’s wallets arrive', () => {
    expect(providers().all.forCurrency('NPR')).toBeNull();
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

  it('charges nothing in a currency no provider sells in, without asking for an account', async () => {
    const { all, findByOrganization } = providers();

    await expect(all.canCharge('org-1', 'NPR')).resolves.toBe(false);
    expect(findByOrganization).not.toHaveBeenCalled();
  });
});
