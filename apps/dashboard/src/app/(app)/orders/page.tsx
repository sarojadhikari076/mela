import { Receipt } from '@gravity-ui/icons';
import { DEFAULT_TIMEZONE, listOrganizationOrdersQuerySchema, roleCan } from '@mela/contracts';
import type { Metadata } from 'next';

import { OrdersDownload, OrdersTable } from '../../../components/orders/orders-table';
import { ORDER_PAID_FILTER, ORDER_STATUS_FILTER } from '../../../lib/labels/order-labels';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { toOrderPage } from '../../../lib/order-rows';
import { getEventOptions } from '../../../lib/server/event-directory';
import { getActiveMembership, getOrganizationOrders } from '../../../lib/server/session';
import { ListPage } from '../../../shared/data/list-page';
import { ListScope } from '../../../shared/data/list-scope';
import { ListToolbar } from '../../../shared/data/list-toolbar';
import { EmptySection, ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Orders · Mela' };

const TITLE = 'Orders';
const DESCRIPTION = 'Every order across your events.';

export type OrdersPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const organization = await getActiveMembership();
  const query = readListParams(listOrganizationOrdersQuerySchema, await searchParams);
  // Beside the orders, not after them. The sidebar's read of the events is the same, cached one.
  const [orders, options] = organization
    ? await Promise.all([
        getOrganizationOrders(organization.id, query),
        getEventOptions(organization.id),
      ])
    : [null, []];

  if (!organization || !orders) {
    return (
      <ForbiddenSection
        description={DESCRIPTION}
        emptyTitle="Your role can't see orders"
        title={TITLE}
      />
    );
  }

  const isFiltered = Boolean(query.q ?? query.status ?? query.eventId ?? query.from ?? query.to);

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

  const eventFilter = {
    param: 'eventId',
    label: 'Filter by event',
    allLabel: 'All events',
    options,
  };

  return (
    <ListPage>
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <ListScope>
        <ListToolbar
          filters={[eventFilter, ORDER_STATUS_FILTER, ORDER_PAID_FILTER]}
          searchLabel="Search orders"
        >
          <OrdersDownload organizationId={organization.id} />
        </ListToolbar>
        <OrdersTable
          showEvent
          canReadHealth={roleCan(organization.role, 'read', 'SensitiveAnswer')}
          canRefund={roleCan(organization.role, 'refund', 'Order')}
          isFiltered={isFiltered}
          organizationId={organization.id}
          // Across an organisation every stamp is the UK's, whatever event it came from.
          page={toOrderPage(orders, DEFAULT_TIMEZONE)}
        />
      </ListScope>
    </ListPage>
  );
}
