import { Receipt } from '@gravity-ui/icons';
import { listOrganizationOrdersQuerySchema, roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';

import { OrdersDownload, OrdersTable } from '../../../components/orders/orders-table';
import { orderPaidFilter, orderStatusFilter } from '../../../lib/labels/order-labels';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { toOrderPage } from '../../../lib/order-rows';
import { getEventOptions } from '../../../lib/server/event-directory';
import { getActiveMembership, getOrganizationOrders } from '../../../lib/server/session';
import { ListScope } from '../../../shared/data/list-scope';
import { ListToolbar } from '../../../shared/data/list-toolbar';
import { EmptySection, ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';
import { ListTemplate } from '../../../shared/templates/list-template';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('ordersPage');

  return { title: `${t('title')} · Mela` };
}

export type OrdersPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const [t, tOrder, language] = await Promise.all([
    getTranslations('ordersPage'),
    getTranslations('order'),
    getLocale(),
  ]);
  const timeZone = await getTimeZone();
  const title = t('title');
  const description = t('description');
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
    return <ForbiddenSection description={description} emptyTitle={t('forbidden')} title={title} />;
  }

  const isFiltered = Boolean(query.q ?? query.status ?? query.eventId ?? query.from ?? query.to);

  if (orders.total === 0 && !isFiltered) {
    return (
      <EmptySection
        description={description}
        emptyHint={t('emptyHint')}
        emptyTitle={t('emptyTitle')}
        icon={Receipt}
        title={title}
      />
    );
  }

  const eventFilter = {
    param: 'eventId',
    label: t('filterEvent'),
    allLabel: t('allEvents'),
    options,
  };

  return (
    <ListTemplate>
      <PageHeader title={title} description={description} />
      <ListScope>
        <ListToolbar
          filters={[eventFilter, orderStatusFilter(tOrder), orderPaidFilter(tOrder)]}
          searchLabel={t('search')}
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
          page={toOrderPage(orders, timeZone, language)}
        />
      </ListScope>
    </ListTemplate>
  );
}
