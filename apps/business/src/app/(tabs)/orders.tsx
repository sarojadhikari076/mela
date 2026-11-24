import { usePull } from '@mela/native/pull';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import {
  audienceQuery,
  orderListQuery,
  type OrderStatus,
} from '../../features/orders/orders-query';
import { OrdersScreen, type OrdersView } from '../../features/orders/orders-screen';
import { useOrderRowHandlers } from '../../features/orders/use-order-actions';
import { useActiveOrganisation } from '../../shared/organisations';
import type { ListTotal } from '../../shared/paging';
import { TabHeader } from '../../shared/tab-header';
import { useSettled } from '../../shared/use-settled';

type FirstPageArgs = { data?: { pages: readonly ListTotal[] } };

/** How long a list is, from its first page. */
const totalOf = (list: FirstPageArgs) => list.data?.pages[0];

/** A pause in typing before the list is asked again. */
const SEARCH_DELAY_MS = 300;

/** The Orders tab (doc 23's M5): the organisation's orders and its audience. */
export default function OrdersRoute() {
  const t = useTranslations('orders');
  const router = useRouter();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const [view, setView] = useState<OrdersView>('orders');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<OrderStatus | null>(null);
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  // A new search or status keeps the last answer on screen until its own arrives (1015).
  const orders = useInfiniteQuery({
    ...orderListQuery(organizationId, q, status),
    enabled: enabled && view === 'orders',
    placeholderData: keepPreviousData,
  });
  const audience = useInfiniteQuery({
    ...audienceQuery(organizationId, q),
    enabled: enabled && view === 'audience',
    placeholderData: keepPreviousData,
  });
  const shown = view === 'orders' ? orders : audience;
  const pull = usePull(shown.refetch);
  const rows = useOrderRowHandlers(organisation);

  return (
    <OrdersScreen
      audience={audience.data?.pages.flatMap(({ items }) => items)}
      counts={orders.data?.pages[0]?.counts}
      failed={shown.isError}
      hasMore={shown.hasNextPage}
      header={<TabHeader title={t('tab')} />}
      isRefreshing={pull.isRefreshing}
      onCall={(phone) => {
        void openURL(`tel:${phone}`);
      }}
      onCancel={rows.onCancel}
      onEmail={(email) => {
        void openURL(`mailto:${email}`);
      }}
      onMore={() => {
        if (!shown.isFetchingNextPage) {
          void shown.fetchNextPage();
        }
      }}
      onOpen={(orderId) => {
        router.push({ pathname: '/order/[id]', params: { id: orderId } });
      }}
      onRefresh={pull.onRefresh}
      onRefund={rows.onRefund}
      onResend={rows.onResend}
      onRetry={() => {
        void shown.refetch();
      }}
      onSearch={setSearch}
      onShareTickets={rows.onShareTickets}
      onShowOrders={(buyer) => {
        // Their orders are the first tab's search, by the address they bought with.
        setSearch(buyer.email || buyer.name);
        setView('orders');
      }}
      onStatus={setStatus}
      onView={setView}
      orders={orders.data?.pages.flatMap(({ items }) => items)}
      search={search}
      status={status}
      timeZone={organisation?.timeZone ?? 'Asia/Kathmandu'}
      total={totalOf(shown)}
      view={view}
    />
  );
}
