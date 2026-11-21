import { ORDER_STATUSES, type AudienceMember, type OrderSummary } from '@mela/contracts';
import { formatDateIn, formatMoney } from '@mela/i18n';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, SearchField, Separator, Spinner, useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { FlatList, Platform, RefreshControl, View } from 'react-native';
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
  const accent = useThemeColor('accent');
  const { view, orders, audience, failed, hasMore, timeZone, onOpen } = props;
  const rows: Row[] | undefined =
    view === 'orders'
      ? orders?.map((order) => ({ kind: 'order', order }))
      : audience?.map((buyer) => ({ kind: 'buyer', buyer }));
  const events = new Set(orders?.map(({ eventId }) => eventId));

  return (
    <Screen edges={Platform.OS === 'ios' ? ['left', 'right'] : ['top', 'left', 'right']}>
      <FlatList
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={
          rows === undefined ? (
            failed ? (
              <View className="gap-3">
                <Text className="text-base text-foreground">{t('failed')}</Text>
                <Button className="self-start" onPress={props.onRetry} variant="secondary">
                  {t('retry')}
                </Button>
              </View>
            ) : (
              <Spinner />
            )
          ) : (
            <View className="gap-1 py-3">
              <Text className="text-base font-medium text-foreground">
                {view === 'orders' ? t('page.emptyTitle') : t('audience.emptyTitle')}
              </Text>
              <Text className="text-sm text-muted">
                {view === 'orders' ? t('page.emptyHint') : t('audience.emptyHint')}
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          hasMore ? <Spinner accessibilityLabel={t('loadingMore')} /> : undefined
        }
        ListHeaderComponent={<ListTop {...props} />}
        contentContainerClassName="p-6"
        contentInsetAdjustmentBehavior="automatic"
        data={rows ?? []}
        keyExtractor={(row) =>
          row.kind === 'order'
            ? row.order.id
            : `${row.buyer.email}|${row.buyer.phone}|${row.buyer.name}`
        }
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onEndReached={() => {
          if (hasMore) {
            props.onMore();
          }
        }}
        refreshControl={
          <RefreshControl
            colors={[accent]}
            onRefresh={props.onRefresh}
            refreshing={props.isRefreshing}
            tintColor={accent}
          />
        }
        renderItem={({ item }) =>
          item.kind === 'order' ? (
            <OrderLine
              onOpen={onOpen}
              order={item.order}
              showsEvent={events.size > 1}
              timeZone={timeZone}
            />
          ) : (
            <BuyerLine buyer={item.buyer} />
          )
        }
      />
    </Screen>
  );
}
