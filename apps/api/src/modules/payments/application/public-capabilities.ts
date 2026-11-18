import { SUPPORTED_CURRENCIES, type PublicCapabilities } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { SmsSender } from '#core/sms/sms-sender.js';

import { PaymentProviders } from './payment-providers.js';

/**
 * What this server can really do, for the storefront's claims (decision 780). Read from the same
 * providers and SMS gateways checkout uses, so a page can't promise what checkout won't offer.
 */
@Injectable()
export class PublicCapabilitiesService {
  constructor(
    private readonly payments: PaymentProviders,
    private readonly sms: SmsSender,
  ) {}

  describe(): PublicCapabilities {
    const providers = this.payments.every.map((provider) => ({
      id: provider.id,
      currencies: SUPPORTED_CURRENCIES.filter((currency) => provider.sellsIn(currency)),
      live: provider.isLive,
    }));

    return {
      providers,
      // Mela collects rupees through a wallet, so payouts follow the first live one.
      payoutsInNpr: providers.some(({ currencies, live }) => live && currencies.includes('NPR')),
      smsCountries: this.sms.countries,
      palaces: { live: true },
    };
  }
}
