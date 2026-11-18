import { Receipt } from '@gravity-ui/icons';
import { listOrdersQuerySchema, roleCan } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { EventOrdersTable } from '../../../../../../components/orders/event-orders-table';
import { OrdersDownload } from '../../../../../../components/orders/orders-table';
import { orderPaidFilter, orderStatusFilter } from '../../../../../../lib/labels/order-labels';
import { readListParams } from '../../../../../../lib/list-params';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getOrders } from '../../../../../../lib/server/session';
import { ListScope } from '../../../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../../../shared/data/list-toolbar';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { PageHeader } from '../../../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../../../shared/templates/list-template';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ordersPage');

  return { title: `${t('title')} · Mela` };
}

export default async function EventOrdersPage({ params, searchParams }: EventListRouteProps) {
  const [t, tOrder] = await Promise.all([getTranslations('ordersPage'), getTranslations('order')]);
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/orders');
  const eventId = event.id;

  const query = readListParams(listOrdersQuerySchema, await searchParams);
  const orders = await getOrders(organization.id, eventId, query);

  if (!orders) {
    return (
      <ForbiddenSection
        level={2}
        description={t('eventDescription')}
        emptyTitle={t('forbidden')}
        title={t('title')}
      />
    );
  }

  const isFiltered = Boolean(query.q ?? query.status ?? query.from ?? query.to);

  if (orders.total === 0 && !isFiltered) {
    return (
      <ListTemplate>
        <PageHeader level={2} title={t('title')} />
        <EmptyState icon={Receipt} size="lg" title={t('emptyTitle')}>
          {t('eventEmptyHint')}
        </EmptyState>
      </ListTemplate>
    );
  }

  return (
    <ListTemplate>
      <PageHeader level={2} title={t('title')} />
      <ListScope>
        <ListToolbar
          filters={[orderStatusFilter(tOrder), orderPaidFilter(tOrder)]}
          searchLabel={t('search')}
        >
          <OrdersDownload eventId={event.id} organizationId={organization.id} />
        </ListToolbar>
        {/*
          The one table that reads from the query cache (doc 18 Phase 4, decision 339). Everything
          above this line is the server's: the organisation and the event, the role check,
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
    </ListTemplate>
  );
}
