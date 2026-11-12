import { getApiClient, getPublicFees } from '@mela/api-client';
import { DEFAULT_CURRENCY, publicFeesSchema } from '@mela/contracts';
import { STANDARD_FEE_SCHEDULE, type FeeSchedule } from '@mela/pricing';
import { cacheLife } from 'next/cache';

/** The marketing pages quote the UK's Standard plan, in the platform's default currency. */
const QUOTED_CURRENCY = DEFAULT_CURRENCY;

/**
 * Mela's standard fee as staff have set it (decision 490), the one checkout charges anyone with no
 * override, so the pricing page and its calculator can't promise a different number. Five minutes
 * at most behind a change. The code's default stands in while the API can't be reached, such as
 * during a build.
 */
export async function getStandardFee(): Promise<FeeSchedule> {
  'use cache';

  cacheLife({ stale: 60, revalidate: 300, expire: 3_600 });

  const fees = await getPublicFees(getApiClient());
  const parsed = publicFeesSchema.safeParse(fees);
  const quoted = parsed.success
    ? parsed.data.fees.find(({ currency }) => currency === QUOTED_CURRENCY)
    : undefined;

  return quoted
    ? { percentBp: quoted.percentBp, fixedMinor: quoted.fixedMinor, capMinor: quoted.capMinor }
    : STANDARD_FEE_SCHEDULE;
}
