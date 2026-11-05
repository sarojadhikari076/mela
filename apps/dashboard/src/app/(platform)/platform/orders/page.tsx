import { listPlatformOrdersQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { ListPage } from '../../../../shared/data/list-page';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { ORDER_STATUS_FILTER } from '../../../../lib/labels/order-labels';
import { OrdersTable } from '../../../../components/platform/platform-tables';
import { PageHeader } from '../../../../shared/shell/page-header';
import { readListParams } from '../../../../lib/list-params';
import { getPlatformOrders } from '../../../../lib/server/platform';

export const metadata: Metadata = { title: 'Orders · Platform · TicketPulse' };

/** For a buyer who writes to TicketPulse rather than the organiser. */
export default async function PlatformOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
