import { Receipt } from '@gravity-ui/icons';
import { listOrganizationOrdersQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { ListPage } from '../../../components/data/list-page';
import { ListScope } from '../../../components/data/list-scope';
import { ListToolbar } from '../../../components/data/list-toolbar';
import { ORDER_STATUS_FILTER } from '../../../components/orders/order-labels';
import { OrdersDownload, OrdersTable } from '../../../components/orders/orders-table';
import { EmptySection, ForbiddenSection } from '../../../components/shell/empty-section';
import { PageHeader } from '../../../components/shell/page-header';
import { readListParams } from '../../../lib/list-params';
import { canReadHealthAnswers, canRefundOrders } from '../../../lib/roles';
import { getActiveMembership, getEvents, getOrganizationOrders } from '../../../lib/session';

export const metadata: Metadata = { title: 'Orders · TicketPulse' };

const TITLE = 'Orders';
const DESCRIPTION = 'Every order across your events.';
const EVENT_FILTER_LIMIT = 100;

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const organization = await getActiveMembership();
  const query = readListParams(listOrganizationOrdersQuerySchema, await searchParams);
  const orders = organization && (await getOrganizationOrders(organization.id, query));

  if (!organization || !orders) {
    return (
      <ForbiddenSection
        description={DESCRIPTION}
        emptyTitle="Your role can't see orders"
        title={TITLE}
      />
    );
  }

  const isFiltered = Boolean(query.q ?? query.status ?? query.eventId);

  if (orders.total === 0 && !isFiltered) {
    return (
      <EmptySection
        description={DESCRIPTION}
        emptyHint="Share an event's link to start selling."
        emptyTitle="No orders yet"
        icon={Receipt}
        title={TITLE}
      />
    );
  }

  const { items: events } = await getEvents(organization.id, {
    page: 1,
    pageSize: EVENT_FILTER_LIMIT,
    sort: 'name',
    dir: 'asc',
  });
  const eventFilter = {
    param: 'eventId',
    label: 'Filter by event',
    allLabel: 'All events',
    options: events.map(({ id, name }) => ({ value: id, label: name })),
  };

  return (
    <ListPage>
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <ListScope>
        <ListToolbar filters={[eventFilter, ORDER_STATUS_FILTER]} searchLabel="Search orders">
          <OrdersDownload organizationId={organization.id} />
        </ListToolbar>
        <OrdersTable
          showEvent
          canReadHealth={canReadHealthAnswers(organization.role)}
          canRefund={canRefundOrders(organization.role)}
          isFiltered={isFiltered}
          organizationId={organization.id}
          page={{
            ...orders,
            items: orders.items.map((order) => ({
              ...order,
              when: formatDateTime(order.paidAt, { timeZone: 'Europe/London' }),
            })),
          }}
        />
      </ListScope>
    </ListPage>
  );
}
