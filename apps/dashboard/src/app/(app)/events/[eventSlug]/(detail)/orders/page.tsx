import { Receipt } from '@gravity-ui/icons';
import { listOrdersQuerySchema, roleCan } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import type { Metadata } from 'next';

import { EventOrdersTable } from '../../../../../../components/orders/event-orders-table';
import { OrdersDownload } from '../../../../../../components/orders/orders-table';
import { ORDER_PAID_FILTER, ORDER_STATUS_FILTER } from '../../../../../../lib/labels/order-labels';
import { readListParams } from '../../../../../../lib/list-params';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getOrders } from '../../../../../../lib/server/session';
import { ListPage } from '../../../../../../shared/data/list-page';
import { ListScope } from '../../../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../../../shared/data/list-toolbar';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';

export const metadata: Metadata = { title: 'Orders · Mela' };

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
        headingLevel={2}
        description={DESCRIPTION}
        emptyTitle="Your role can't see orders"
        title={TITLE}
      />
    );
  }

  const isFiltered = Boolean(query.q ?? query.status ?? query.from ?? query.to);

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
        <ListToolbar filters={[ORDER_STATUS_FILTER, ORDER_PAID_FILTER]} searchLabel="Search orders">
          <OrdersDownload eventId={event.id} organizationId={organization.id} />
        </ListToolbar>
        {/*
          The one table that reads from the query cache (doc 18 Phase 4, decision 339). Everything
          above this line is still the server's: the organisation and the event, the role check,
          the list parameters and this first page of rows, which `initial` seeds into the cache
          under the key the browser reads. So the rows are in the HTML and update from the live
          stream after it.
        */}
        <EventOrdersTable
          canReadHealth={roleCan(organization.role, 'read', 'SensitiveAnswer')}
          canRefund={roleCan(organization.role, 'refund', 'Order')}
          eventId={eventId}
          initial={orders}
          isFiltered={isFiltered}
          organizationId={organization.id}
          query={query}
          timeZone={event.timezone}
        />
      </ListScope>
    </ListPage>
  );
}
