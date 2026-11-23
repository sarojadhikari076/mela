import { ORDER_STATUSES, type AudienceMember, type OrderSummary } from '@mela/contracts';
import { formatDateIn, formatMoney } from '@mela/i18n';
import { InitialsAvatar } from '@mela/native/ui/initials-avatar';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { ListRow } from '@mela/native/ui/row';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { Choice } from '../../shared/choice';
import { OrderLine } from '../../shared/order-line';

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

/**
 * Someone who has bought (decision 1015): their initials, how many orders and when they last
 * bought under their name, and what they spent at the end, each currency on its own, never added.
 */
function BuyerLine({ buyer }: BuyerLineProps) {
  const t = useTranslations('orders.audience');
  const language = useLocale();
  const name = buyer.name || buyer.email || buyer.phone;
  const [first, ...others] = buyer.spent.map((amount) => formatMoney(amount));
  const subtitle = `${t('ordersCount', { count: buyer.orders })} · ${t('lastOn', {
    when: formatDateIn(buyer.lastOrderAt, { language }),
  })}`;

  return (
    <ListRow
      accessibilityLabel={[
        name,
        subtitle,
        ...buyer.spent.map((amount) => formatMoney(amount)),
      ].join(', ')}
      leading={<InitialsAvatar name={name} size="sm" />}
      subtitle={subtitle}
      title={name}
      value={first}
      valueDetail={others.length > 0 ? others.join(' · ') : undefined}
    />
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
