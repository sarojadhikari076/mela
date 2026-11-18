import { PROVIDER_FEATURES, type CurrencyCode, type PaymentProviderId } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { FeatureGate } from '../../platform-settings/index.js';
import { EsewaPayments } from '../infrastructure/esewa-payments.js';
import { KhaltiPayments } from '../infrastructure/khalti-payments.js';
import type { PaymentProvider } from '../infrastructure/payment-provider.js';
import { StripePayments } from '../infrastructure/stripe-payments.js';

/**
 * Every payment provider, and which sell in each currency (decision 434). A checkout is paid
 * through the one its buyer chose from those offered, and everything after asks the one its
 * payment records.
 */
@Injectable()
export class PaymentProviders {
  /** In the order a buyer is offered them, which is `PAYMENT_PROVIDERS`'s. */
  private readonly all: readonly PaymentProvider[];
  private readonly byId: ReadonlyMap<PaymentProviderId, PaymentProvider>;

  constructor(
    stripe: StripePayments,
    khalti: KhaltiPayments,
    esewa: EsewaPayments,
    private readonly features: FeatureGate,
  ) {
    this.all = [stripe, khalti, esewa];
    this.byId = new Map(this.all.map((provider) => [provider.id, provider]));
  }

  /** Every provider, set up or not, in the order a buyer is offered them. */
  get every(): readonly PaymentProvider[] {
    return this.all;
  }

  /**
   * Stripe for pounds and Australian dollars; Khalti and eSewa for rupees (decisions 436 and 437),
   * each only where this server has its keys. Read from the environment alone, so every checkout
   * view can ask.
   */
  offered(currency: CurrencyCode): PaymentProvider[] {
    return this.all.filter((provider) => provider.isSetUp && provider.sellsIn(currency));
  }

  /**
   * What this organisation's buyers may pay with: those offered in the currency, less any Mela has
   * switched off for it (decision 498). Read from cached settings, so a checkout view can ask.
   */
  async offeredTo(organizationId: string, currency: CurrencyCode): Promise<PaymentProvider[]> {
    const features = await this.features.featuresFor(organizationId);

    return this.offered(currency).filter(({ id }) => features[PROVIDER_FEATURES[id]]);
  }

  /** The buyer's choice if it is offered, or the first offered; null when there is none. */
  async choose(
    organizationId: string,
    currency: CurrencyCode,
    id?: PaymentProviderId,
  ): Promise<PaymentProvider | null> {
    const offered = await this.offeredTo(organizationId, currency);

    return (id === undefined ? offered[0] : offered.find((provider) => provider.id === id)) ?? null;
  }

  /** The one a stored payment names. Throws for a name nothing provides, which is broken data. */
  get(id: PaymentProviderId): PaymentProvider {
    const provider = this.byId.get(id);

    if (!provider) {
      throw new RangeError(`No payment provider "${id}"`);
    }

    return provider;
  }

  /** What publishing anything paid, and every basket with a price, asks first: can anyone pay? */
  async canCharge(organizationId: string, currency: CurrencyCode): Promise<boolean> {
    for (const provider of await this.offeredTo(organizationId, currency)) {
      if ((await provider.payee(organizationId)) !== null) {
        return true;
      }
    }

    return false;
  }
}
