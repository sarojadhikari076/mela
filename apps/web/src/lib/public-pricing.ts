import { getApiClient, getPublicFees } from '@mela/api-client';
import { publicFeesSchema, SUPPORTED_CURRENCIES, type CurrencyCode } from '@mela/contracts';
import { FEE_SCHEDULES, type FeeSchedule } from '@mela/pricing';
import { cacheLife } from 'next/cache';

export type CurrencyPricing = {
  schedule: FeeSchedule;
  /** What a buyer pays to have their tickets texted, to a mobile at home and abroad. */
  sms: { home: number; abroad: number } | null;
};

export type PublicPricing = Readonly<Record<CurrencyCode, CurrencyPricing>>;

/**
 * Mela's fee in every currency as staff have set it (decision 490), the one checkout charges
 * anyone with no override, so no marketing page can promise a different number. The pricing page
 * shows them all, one market at a time (decision 582). Five minutes at most behind a change. The
 * code's own schedules stand in while the API can't be reached, such as during a build, and SMS
 * is left out then rather than guessed.
 */
export async function getPublicPricing(): Promise<PublicPricing> {
  'use cache';

  cacheLife({ stale: 60, revalidate: 300, expire: 3_600 });

  const parsed = publicFeesSchema.safeParse(await getPublicFees(getApiClient()));
  const fees = parsed.success ? parsed.data.fees : [];
  const sms = parsed.success ? parsed.data.sms : [];

  return Object.fromEntries(
    SUPPORTED_CURRENCIES.map((currency) => {
      const fee = fees.find((entry) => entry.currency === currency);
      const text = sms.find((entry) => entry.currency === currency);

      return [
        currency,
        {
          schedule: fee
            ? { percentBp: fee.percentBp, fixedMinor: fee.fixedMinor, capMinor: fee.capMinor }
            : FEE_SCHEDULES[currency],
          sms: text ? { home: text.home, abroad: text.abroad } : null,
        },
      ];
    }),
  ) as Record<CurrencyCode, CurrencyPricing>;
}
