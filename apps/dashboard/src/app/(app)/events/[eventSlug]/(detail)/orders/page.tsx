import { Receipt } from '@gravity-ui/icons';
import { listOrdersQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';
import type { Metadata } from 'next';

import { OrdersDownload, OrdersTable } from '../../../../../../components/orders/orders-table';
import { ORDER_STATUS_FILTER } from '../../../../../../lib/labels/order-labels';
import { readListParams } from '../../../../../../lib/list-params';
import { canReadHealthAnswers, canRefundOrders } from '../../../../../../lib/roles';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getOrders } from '../../../../../../lib/server/session';
import { ListPage } from '../../../../../../shared/data/list-page';
import { ListScope } from '../../../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../../../shared/data/list-toolbar';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';

export const metadata: Metadata = { title: 'Orders · TicketPulse' };

const TITLE = 'Orders';
const DESCRIPTION = 'Everyone who has bought from this event.';

export default async function EventOrdersPage({ params, searchParams }: EventListRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/orders');
  const eventId = event.id;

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
