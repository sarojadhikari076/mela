import { listPlatformOrdersQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { OrdersTable } from '../../../../components/platform/platform-tables';
import { ORDER_STATUS_FILTER } from '../../../../lib/labels/order-labels';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getPlatformOrders } from '../../../../lib/server/platform';
import { ListPage } from '../../../../shared/data/list-page';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Orders · Platform · TicketPulse' };

export type PlatformOrdersPageProps = {
  searchParams: Promise<ListQuery>;
};

/** For a buyer who writes to TicketPulse rather than the organiser. */
export default async function PlatformOrdersPage({ searchParams }: PlatformOrdersPageProps) {
  const query = readListParams(listPlatformOrdersQuerySchema, await searchParams);
  const page = await getPlatformOrders(query);

  return (
    <ListPage>
      <PageHeader
        description="Find any order by its code, the buyer's name or email, or its Stripe payment."
        title="Orders"
      />
      <ListScope>
        <ListToolbar filters={[ORDER_STATUS_FILTER]} searchLabel="Search orders" />
        <OrdersTable
          page={{
            ...page,
            items: page.items.map((order) => ({
              ...order,
              when: formatDateTime(order.paidAt, { timeZone: 'Europe/London' }),
            })),
          }}
        />
      </ListScope>
    </ListPage>
  );
}
