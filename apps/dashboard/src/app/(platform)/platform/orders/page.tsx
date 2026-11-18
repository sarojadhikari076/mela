import { listPlatformOrdersQuerySchema } from '@mela/contracts';
import { HOME_TIME_ZONE, formatDateTime } from '@mela/i18n';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { OrdersTable } from '../../../../components/platform/platform-orders-table';
import { orderStatusFilter } from '../../../../lib/labels/order-labels';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getPlatformOrders } from '../../../../lib/server/platform';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export const metadata: Metadata = { title: 'Orders · Platform · Mela' };

export type PlatformOrdersPageProps = {
  searchParams: Promise<ListQuery>;
};

/** For a buyer who writes to Mela rather than the organiser. */
export default async function PlatformOrdersPage({ searchParams }: PlatformOrdersPageProps) {
  const query = readListParams(listPlatformOrdersQuerySchema, await searchParams);
  const page = await getPlatformOrders(query);
  // The console reads in English (decision 443).
  const statusFilter = orderStatusFilter(
    await getTranslations({ locale: 'en', namespace: 'order' }),
  );

  return (
    <ListTemplate>
      <PageHeader
        description="Find any order by its code, the buyer's name or email, or its Stripe payment."
        title="Orders"
      />
      <ListScope>
        <ListToolbar filters={[statusFilter]} searchLabel="Search orders" />
        <OrdersTable
          page={{
            ...page,
            items: page.items.map((order) => ({
              ...order,
              when: formatDateTime(order.paidAt, { timeZone: HOME_TIME_ZONE }),
            })),
          }}
        />
      </ListScope>
    </ListTemplate>
  );
}
