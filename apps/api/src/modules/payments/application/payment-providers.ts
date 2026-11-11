import type { CurrencyCode, PaymentProviderId } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { KhaltiPayments } from '../infrastructure/khalti-payments.js';
import type { PaymentProvider } from '../infrastructure/payment-provider.js';
import { StripePayments } from '../infrastructure/stripe-payments.js';

/**
 * Every payment provider, and which one sells in each currency (decision 434). A checkout is paid
 * through the one its currency names, and everything after asks the one its payment records.
 */
@Injectable()
export class PaymentProviders {
  private readonly all: readonly PaymentProvider[];
  private readonly byId: ReadonlyMap<PaymentProviderId, PaymentProvider>;

  constructor(stripe: StripePayments, khalti: KhaltiPayments) {
    this.all = [stripe, khalti];
    this.byId = new Map(this.all.map((provider) => [provider.id, provider]));
  }

  /** Stripe for pounds and Australian dollars, Khalti for rupees (decision 436). */
  forCurrency(currency: CurrencyCode): PaymentProvider | null {
    return this.all.find((provider) => provider.sellsIn(currency)) ?? null;
  }

  /** The one a stored payment names. Throws for a name nothing provides, which is broken data. */
  get(id: PaymentProviderId): PaymentProvider {
    const provider = this.byId.get(id);

    if (!provider) {
      throw new RangeError(`No payment provider "${id}"`);
    }

    return provider;
  }

  /** What publishing anything paid, and every basket with a price, asks first. */
  async canCharge(organizationId: string, currency: CurrencyCode): Promise<boolean> {
    const provider = this.forCurrency(currency);

    return provider !== null && (await provider.payee(organizationId)) !== null;
  }
}
