import { Receipt } from '@gravity-ui/icons';
import { listOrdersQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ListPage } from '../../../../../../components/data/list-page';
import { ListScope } from '../../../../../../components/data/list-scope';
import { ListToolbar } from '../../../../../../components/data/list-toolbar';
import { ORDER_STATUS_FILTER } from '../../../../../../components/orders/order-labels';
import { OrdersDownload, OrdersTable } from '../../../../../../components/orders/orders-table';
import { ForbiddenSection } from '../../../../../../components/shell/empty-section';
import { readListParams } from '../../../../../../lib/list-params';
import { canReadHealthAnswers, canRefundOrders } from '../../../../../../lib/roles';
import { getActiveMembership, getEvent, getOrders } from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Orders · TicketPulse' };

const TITLE = 'Orders';
const DESCRIPTION = 'Everyone who has bought from this event.';

export default async function EventOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  const query = readListParams(listOrdersQuerySchema, await searchParams);
  const orders = await getOrders(organization.id, eventId, query);

  if (!orders) {
    return (
      <ForbiddenSection
        description={DESCRIPTION}
        emptyTitle="Your role can't see orders"
        title={TITLE}
      />
    );
  }

  const isFiltered = Boolean(query.q ?? query.status);

  if (orders.total === 0 && !isFiltered) {
    return (
      <EmptyState icon={Receipt} size="lg" title="No orders yet">
        Share your event link to start selling.
      </EmptyState>
    );
  }

  return (
    <ListPage>
      <ListScope>
        <ListToolbar filters={[ORDER_STATUS_FILTER]} searchLabel="Search orders">
          <OrdersDownload eventId={event.id} organizationId={organization.id} />
        </ListToolbar>
        <OrdersTable
          canReadHealth={canReadHealthAnswers(organization.role)}
          canRefund={canRefundOrders(organization.role)}
          isFiltered={isFiltered}
          organizationId={organization.id}
          page={{
            ...orders,
            items: orders.items.map((order) => ({
              ...order,
              when: formatDateTime(order.paidAt, { timeZone: event.timezone }),
            })),
          }}
        />
      </ListScope>
    </ListPage>
  );
}
