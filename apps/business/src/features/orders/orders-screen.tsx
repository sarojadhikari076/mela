import { ORDER_STATUSES, type AudienceMember, type OrderSummary } from '@mela/contracts';
import { formatDateIn, formatMoney } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { SearchField } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { OrderLine } from '../../shared/order-line';
import { PagedList } from '../../shared/paged-list';

import type { OrderStatus } from './orders-query';

export type OrdersView = 'orders' | 'audience';

export type OrdersScreenProps = {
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
  timeZone: string;
  onOpen: (orderId: string) => void;
};

type Row = { kind: 'order'; order: OrderSummary } | { kind: 'buyer'; buyer: AudienceMember };

const ALL = 'ALL';

type BuyerLineProps = { buyer: AudienceMember };

/** Someone who has bought: their orders, when they last did, and what they spent in each currency. */
function BuyerLine({ buyer }: BuyerLineProps) {
  const t = useTranslations('orders.audience');
  const language = useLocale();

  return (
    <View accessible className="flex-row items-center gap-3 py-3">
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-medium text-foreground" numberOfLines={1}>
          {buyer.name || buyer.email || buyer.phone}
        </Text>
        <Text className="text-sm text-muted" numberOfLines={1}>
          {`${t('ordersCount', { count: buyer.orders })} · ${t('lastOn', {
            when: formatDateIn(buyer.lastOrderAt, { language }),
          })}`}
        </Text>
      </View>
      <Text className="text-base text-foreground tabular-nums">
        {buyer.spent.map((amount) => formatMoney(amount)).join(' · ')}
      </Text>
    </View>
  );
}

type ListTopProps = Pick<
  OrdersScreenProps,
  'header' | 'view' | 'onView' | 'search' | 'onSearch' | 'status' | 'onStatus'
>;

/** Above the list: the tab's header, orders or the audience, the search, and the status. */
function ListTop({ header, view, onView, search, onSearch, status, onStatus }: ListTopProps) {
  const t = useTranslations('orders');

  return (
    <View className="gap-4 pb-2">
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
      <SearchField onChange={onSearch} value={search}>
        <SearchField.Group>
          <SearchField.SearchIcon />
          <SearchField.Input
            accessibilityLabel={view === 'orders' ? t('page.search') : t('audience.search')}
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect={false}
            placeholder={view === 'orders' ? t('page.search') : t('audience.search')}
          />
          <SearchField.ClearButton />
        </SearchField.Group>
      </SearchField>
      {view === 'orders' && (
        <Choice
          label={t('order.filter.status')}
          onChange={(value) => {
            onStatus(value === ALL ? null : value);
          }}
          options={[
            { value: ALL, label: t('statusAll') },
            ...ORDER_STATUSES.map((value) => ({ value, label: t(`order.status.${value}`) })),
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
          <OrderLine
            onOpen={onOpen}
            order={row.order}
            showsEvent={events.size > 1}
            timeZone={timeZone}
          />
        ) : (
          <BuyerLine buyer={row.buyer} />
        )
      }
      rows={rows}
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
