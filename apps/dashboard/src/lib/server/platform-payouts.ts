import { platformPayoutsControllerList } from '@mela/api-client';
import { platformPayoutListSchema, type ListPlatformPayoutsQuery } from '@mela/contracts';
import { formatDate } from '@mela/i18n';

import { read, signedIn } from './platform';

/** Staff's payouts in one state (decision 466), each with when it was asked for. */
export async function listPlatformPayouts(query: ListPlatformPayoutsQuery) {
  const page = await read(
    platformPayoutListSchema,
    'payouts',
    platformPayoutsControllerList({ ...(await signedIn()), query }),
  );

  return {
    ...page,
    items: page.items.map((payout) => ({ ...payout, when: formatDate(payout.requestedAt) })),
  };
}
