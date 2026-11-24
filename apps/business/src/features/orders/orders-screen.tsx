import {
  ORDER_STATUSES,
  type AudienceMember,
  type OrderCounts,
  type OrderSummary,
} from '@mela/contracts';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { countArgs, type ListTotal } from '../../shared/paging';

import { BuyerLine, OrderRow, type BuyerHandlers, type OrderRowHandlers } from './order-rows';
import type { OrderStatus } from './orders-query';

export type OrdersView = 'orders' | 'audience';

export type OrdersScreenProps = OrderRowHandlers &
  BuyerHandlers & {
    header: ReactNode;
    view: OrdersView;
    onView: (view: OrdersView) => void;
    search: string;
    onSearch: (search: string) => void;
    status: OrderStatus | null;
    onStatus: (status: OrderStatus | null) => void;
    /** Undefined until the API has answered. */
    orders: OrderSummary[] | undefined;
    audience: AudienceMember[] | undefined;
    failed: boolean;
    onRetry: () => void;
    hasMore: boolean;
    onMore: () => void;
    isRefreshing: boolean;
    onRefresh: () => void;
    /** The first page of the orders shown, which says how many there are in all. */
    total?: ListTotal;
    /** How many orders each status holds, from the first page, for the pills. */
    counts?: OrderCounts;
    timeZone: string;
    onOpen: (orderId: string) => void;
  };

type Row = { kind: 'order'; order: OrderSummary } | { kind: 'buyer'; buyer: AudienceMember };

const ALL = 'ALL';

type ListTopProps = Pick<
  OrdersScreenProps,
  'header' | 'view' | 'onView' | 'search' | 'onSearch' | 'status' | 'onStatus' | 'counts'
>;

/** Above the list: the tab's header, orders or the audience, the search, and the status. */
function ListTop({
  header,
  view,
  onView,
  search,
  onSearch,
  status,
  onStatus,
  counts,
}: ListTopProps) {
  const t = useTranslations('orders');

  return (
    <View className="gap-4">
      {header}
      <Choice
        label={t('tab')}
        onChange={onView}
        options={(['orders', 'audience'] as const).map((value) => ({
          value,
          label: t(`segments.${value}`),
        }))}
        value={view}
      />
      <ListSearch
        label={view === 'orders' ? t('page.search') : t('audience.search')}
        onChange={onSearch}
        value={search}
      />
      {view === 'orders' && (
        <Choice
          label={t('order.filter.status')}
          onChange={(value) => {
            onStatus(value === ALL ? null : value);
          }}
          options={[
            { value: ALL, label: t('statusAll'), count: counts?.ALL },
            ...ORDER_STATUSES.map((value) => ({
              value,
              label: t(`order.status.${value}`),
              count: counts?.[value],
            })),
          ]}
          value={status ?? ALL}
        />
      )}
    </View>
  );
}

/**
 * The Orders tab (doc 23's M5): every event's orders, newest first, found by code, name or email
 * and narrowed by status, a page at a time as it scrolls; and the audience, everyone who has
 * bought. An order opens on its own screen.
 */
export function OrdersScreen(props: OrdersScreenProps) {
  const t = useTranslations('orders');
  const { view, orders, audience, timeZone, onOpen } = props;
  const count = useTranslations(view === 'orders' ? 'orders' : 'orders.audience');
  const rows: Row[] | undefined =
    view === 'orders'
      ? orders?.map((order) => ({ kind: 'order', order }))
      : audience?.map((buyer) => ({ kind: 'buyer', buyer }));
  const events = new Set(orders?.map(({ eventId }) => eventId));

  return (
    <PagedList
      failed={props.failed}
      hasMore={props.hasMore}
      isRefreshing={props.isRefreshing}
      emptyIcon={view === 'orders' ? 'orders' : 'guests'}
      hasLeading
      keyOf={(row) =>
        row.kind === 'order'
          ? row.order.id
          : `${row.buyer.email}|${row.buyer.phone}|${row.buyer.name}`
      }
      onMore={props.onMore}
      onRefresh={props.onRefresh}
      onRetry={props.onRetry}
      render={(row) =>
        row.kind === 'order' ? (
          <OrderRow
            onCancel={props.onCancel}
            onOpen={onOpen}
            onRefund={props.onRefund}
            onResend={props.onResend}
            onShareTickets={props.onShareTickets}
            order={row.order}
            showsEvent={events.size > 1}
            timeZone={timeZone}
          />
        ) : (
          <BuyerLine
            buyer={row.buyer}
            onCall={props.onCall}
            onEmail={props.onEmail}
            onShowOrders={props.onShowOrders}
          />
        )
      }
      rows={rows}
      summary={props.total === undefined ? undefined : count('count', countArgs(props.total))}
      top={<ListTop {...props} />}
      words={{
        emptyTitle: view === 'orders' ? t('page.emptyTitle') : t('audience.emptyTitle'),
        emptyHint: view === 'orders' ? t('page.emptyHint') : t('audience.emptyHint'),
        failed: t('failed'),
        retry: t('retry'),
      }}
    />
  );
}
