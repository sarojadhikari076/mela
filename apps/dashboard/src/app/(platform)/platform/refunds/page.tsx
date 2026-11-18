import { listRefundsByHandQuerySchema, REFUND_BY_HAND_DAYS } from '@mela/contracts';
import type { Metadata } from 'next';

import { RefundsByHandTable } from '../../../../components/platform/refunds-by-hand-table';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { listRefundsByHand } from '../../../../lib/server/platform-refunds';
import { getCurrentUser } from '../../../../lib/server/session';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export const metadata: Metadata = { title: 'Refunds to send · Platform · Mela' };

export type PlatformRefundsPageProps = { searchParams: Promise<ListQuery> };

/** Refunds only a person can send, from the wallet's merchant portal (decision 465). */
export default async function PlatformRefundsPage({ searchParams }: PlatformRefundsPageProps) {
  const query = readListParams(listRefundsByHandQuerySchema, await searchParams);
  const [page, user] = await Promise.all([listRefundsByHand(query), getCurrentUser()]);

  return (
    <ListTemplate>
      <PageHeader
        description={`eSewa refunds, and part of a Khalti payment, sent from the wallet's merchant portal. Nepal gives ${String(REFUND_BY_HAND_DAYS)} days. Oldest first.`}
        title="Refunds to send"
      />
      <ListScope>
        <ListToolbar
          filters={[
            {
              param: 'view',
              label: 'Show',
              allLabel: 'Waiting',
              options: [{ value: 'done', label: 'Done' }],
            },
          ]}
        />
        <RefundsByHandTable isAdmin={user?.platformRole === 'ADMIN'} page={page} />
      </ListScope>
    </ListTemplate>
  );
}
