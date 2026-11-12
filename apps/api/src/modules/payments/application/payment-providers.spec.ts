import type { FeatureMap } from '@mela/contracts';
import { describe, expect, it, vi } from 'vitest';

import type { FeatureGate } from '../../platform-settings/index.js';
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

/** Every switch on, as for an organisation nobody has changed, unless a test says otherwise. */
const ALL_ON: FeatureMap = {
  sms: true,
  boxOffice: true,
  stripe: true,
  khalti: true,
  esewa: true,
  discovery: true,
  guestLists: true,
  attendeeReports: true,
};

/** Stripe over an organisation whose account is `account`, and Nepal's wallets, set up or not. */
function providers(
  account: typeof ACTIVE | null = ACTIVE,
  setUp: SetUp = {},
  switches: Partial<FeatureMap> = {},
) {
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
    all: new PaymentProviders(stripe, khalti, esewa, {
      featuresFor: () => Promise.resolve({ ...ALL_ON, ...switches }),
    } as unknown as FeatureGate),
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

  it("charges through the buyer's choice, or the first offered, and nothing else", async () => {
    const { all, stripe, khalti, esewa } = providers();

    await expect(all.choose('org-1', 'GBP')).resolves.toBe(stripe);
    await expect(all.choose('org-1', 'NPR')).resolves.toBe(khalti);
    await expect(all.choose('org-1', 'NPR', 'ESEWA')).resolves.toBe(esewa);
    await expect(all.choose('org-1', 'NPR', 'STRIPE')).resolves.toBeNull();
    await expect(
      providers(ACTIVE, { khalti: false }).all.choose('org-1', 'NPR', 'KHALTI'),
    ).resolves.toBeNull();
  });

  it('offers nothing Mela has switched off for the organisation (decision 498)', async () => {
    const { all, esewa } = providers(ACTIVE, {}, { khalti: false });

    await expect(all.offeredTo('org-1', 'NPR')).resolves.toEqual([esewa]);
    await expect(all.choose('org-1', 'NPR', 'KHALTI')).resolves.toBeNull();
    await expect(
      providers(ACTIVE, {}, { stripe: false }).all.canCharge('org-1', 'GBP'),
    ).resolves.toBe(false);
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
