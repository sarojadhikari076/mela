import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import {
  audienceQuery,
  orderListQuery,
  type OrderStatus,
} from '../../features/orders/orders-query';
import { OrdersScreen, type OrdersView } from '../../features/orders/orders-screen';
import { useActiveOrganisation } from '../../shared/organisations';
import { TabHeader } from '../../shared/tab-header';
import { usePull } from '../../shared/use-pull';
import { useSettled } from '../../shared/use-settled';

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

  return (
    <OrdersScreen
      audience={audience.data?.pages.flatMap(({ items }) => items)}
      failed={shown.isError}
      hasMore={shown.hasNextPage}
      header={<TabHeader title={t('tab')} />}
      isRefreshing={pull.isRefreshing}
      onMore={() => {
        if (!shown.isFetchingNextPage) {
          void shown.fetchNextPage();
        }
      }}
      onOpen={(orderId) => {
        router.push({ pathname: '/order/[id]', params: { id: orderId } });
      }}
      onRefresh={pull.onRefresh}
      onRetry={() => {
        void shown.refetch();
      }}
      onSearch={setSearch}
      onStatus={setStatus}
      onView={setView}
      orders={orders.data?.pages.flatMap(({ items }) => items)}
      search={search}
      status={status}
      timeZone={organisation?.timeZone ?? 'Asia/Kathmandu'}
      view={view}
    />
  );
}
