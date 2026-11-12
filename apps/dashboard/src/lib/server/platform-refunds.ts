import { platformRefundsControllerList } from '@mela/api-client';
import { refundByHandListSchema, type ListRefundsByHandQuery } from '@mela/contracts';
import { formatDate } from '@mela/i18n';

import { read, signedIn } from './platform';

/** Refunds sent by hand (decision 465), each with when it is due and whether that has passed. */
export async function listRefundsByHand(query: ListRefundsByHandQuery) {
  const page = await read(
    refundByHandListSchema,
    'refunds to send',
    platformRefundsControllerList({ ...(await signedIn()), query }),
  );
  const now = Date.now();

  return {
    ...page,
    items: page.items.map((refund) => ({
      ...refund,
      when: formatDate(refund.createdAt),
      due: formatDate(refund.dueAt),
      isOverdue: Date.parse(refund.dueAt) < now,
    })),
  };
}
