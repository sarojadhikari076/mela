import { describe, expect, it, vi } from 'vitest';

import type { EsewaApi } from '../infrastructure/esewa-api.js';
import { EsewaPayments } from '../infrastructure/esewa-payments.js';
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

type SetUp = { stripe?: boolean; khalti?: boolean; esewa?: boolean };

/** Stripe over an organisation whose account is `account`, and Nepal's wallets, set up or not. */
function providers(account: typeof ACTIVE | null = ACTIVE, setUp: SetUp = {}) {
  const {
    stripe: isStripeSetUp = true,
    khalti: isKhaltiSetUp = true,
    esewa: isEsewaSetUp = true,
  } = setUp;
  const findByOrganization = vi.fn().mockResolvedValue(account);
  const accounts = { findByOrganization } as unknown as PaymentAccountsRepository;
  const stripe = new StripePayments({ isConfigured: isStripeSetUp } as StripeApi, accounts);
  const khalti = new KhaltiPayments({ isConfigured: isKhaltiSetUp } as KhaltiApi);
  const esewa = new EsewaPayments({ isConfigured: isEsewaSetUp } as EsewaApi);

  return {
    all: new PaymentProviders(stripe, khalti, esewa),
    stripe,
    khalti,
    esewa,
    findByOrganization,
  };
}

describe('PaymentProviders', () => {
  it('offers pounds and Australian dollars through Stripe alone', () => {
    const { all, stripe } = providers();

    expect(all.offered('GBP')).toEqual([stripe]);
    expect(all.offered('AUD')).toEqual([stripe]);
  });

  it('still offers Stripe on a server without its keys, which refuses only at the payment', () => {
    const noKeys = providers(ACTIVE, { stripe: false });

    expect(noKeys.all.offered('GBP')).toEqual([noKeys.stripe]);
  });

  it('offers rupees through each wallet set up here, Khalti first', () => {
    const { all, khalti, esewa } = providers();

    const noKhalti = providers(ACTIVE, { khalti: false });

    expect(all.offered('NPR')).toEqual([khalti, esewa]);
    expect(noKhalti.all.offered('NPR')).toEqual([noKhalti.esewa]);
  });

  it("charges through the buyer's choice, or the first offered, and nothing else", () => {
    const { all, stripe, khalti, esewa } = providers();

    expect(all.choose('GBP')).toBe(stripe);
    expect(all.choose('NPR')).toBe(khalti);
    expect(all.choose('NPR', 'ESEWA')).toBe(esewa);
    expect(all.choose('NPR', 'STRIPE')).toBeNull();
    expect(providers(ACTIVE, { khalti: false }).all.choose('NPR', 'KHALTI')).toBeNull();
  });

  it('finds the provider a stored payment names', () => {
    const { all, stripe, esewa } = providers();

    expect(all.get('STRIPE')).toBe(stripe);
    expect(all.get('ESEWA')).toBe(esewa);
  });

  it('can charge an organisation only through an active account', async () => {
    await expect(providers().all.canCharge('org-1', 'GBP')).resolves.toBe(true);
    await expect(
      providers({ ...ACTIVE, payoutsEnabled: false }).all.canCharge('org-1', 'GBP'),
    ).resolves.toBe(false);
    await expect(providers(null).all.canCharge('org-1', 'GBP')).resolves.toBe(false);
  });

  it('charges rupees wherever either wallet is set up, with Mela as the payee', async () => {
    const { all, findByOrganization } = providers();

    await expect(all.canCharge('org-1', 'NPR')).resolves.toBe(true);
    await expect(providers(ACTIVE, { khalti: false }).all.canCharge('org-1', 'NPR')).resolves.toBe(
      true,
    );
    await expect(
      providers(ACTIVE, { khalti: false, esewa: false }).all.canCharge('org-1', 'NPR'),
    ).resolves.toBe(false);
    expect(findByOrganization).not.toHaveBeenCalled();
  });
});
