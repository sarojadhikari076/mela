import { SUPPORTED_CURRENCIES, type PublicFees } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { resolveFee, resolveSmsFees } from '../domain/fee-resolution.js';

import { PlatformSettings } from './platform-settings.js';

/** Mela's standard terms, the ones no organisation's override touches, as the pricing page quotes. */
@Injectable()
export class PublicFeesService {
  constructor(private readonly settings: PlatformSettings) {}

  async describe(): Promise<PublicFees> {
    const [schedules, sms] = await Promise.all([
      this.settings.get('fees.schedules'),
      this.settings.get('fees.sms'),
    ]);
    // No organisation, so no override: the time doesn't matter.
    const now = new Date(0);

    return {
      fees: SUPPORTED_CURRENCIES.map((currency) => {
        const { percentBp, fixedMinor, capMinor } = resolveFee({
          currency,
          overrides: [],
          platform: schedules,
          now,
        });

        return { currency, percentBp, fixedMinor, capMinor };
      }),
      sms: SUPPORTED_CURRENCIES.flatMap((currency) => {
        const fees = resolveSmsFees(currency, sms);

        return fees ? [{ currency, ...fees }] : [];
      }),
    };
  }
}
