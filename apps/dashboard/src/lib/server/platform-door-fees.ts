import { platformDoorFeesControllerOwed } from '@mela/api-client';
import { doorFeesOwedListSchema, type ListDoorFeesOwed } from '@mela/contracts';
import { formatDate } from '@mela/i18n';

import { read, signedIn } from './platform';

/** Door fees owed to Mela (decision 470), each with when its oldest sale was. */
export async function listDoorFeesOwed(query: ListDoorFeesOwed) {
  const page = await read(
    doorFeesOwedListSchema,
    'door fees owed',
    platformDoorFeesControllerOwed({ ...(await signedIn()), query }),
  );

  return {
    ...page,
    items: page.items.map((row) => ({ ...row, when: formatDate(row.oldestSaleAt) })),
  };
}
