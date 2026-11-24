import { ORDER_STATUS_LABELS, ORDER_STATUSES, type OrderStatus } from '@mela/contracts';
import { formatDateTime, formatMoney, HOME_TIME_ZONE, PAYMENT_PROVIDER_LABELS } from '@mela/i18n';
import { showMenu } from '@mela/native/action-menu';
import { usePull } from '@mela/native/pull';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';

import { ConsoleOrderLine, countWords } from '../features/console/console-lists';
import { ordersQuery } from '../features/console/console-queries';
import { WEB_URL } from '../lib/config';
import { Choice } from '../shared/choice';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;
const EVERY = 'ALL';

/**
 * Every order on Mela (decision 1029), for a buyer who writes to Mela rather than the organiser:
 * found by its code, the buyer's name or email, or its payment, and narrowed by its state. An
 * order's menu says who paid what, and through which provider, and opens its event's page.
 */
export default function ConsoleOrdersRoute() {
  const [status, setStatus] = useState<OrderStatus | null>(null);
  const [search, setSearch] = useState('');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const orders = useInfiniteQuery({ ...ordersQuery(status, q), placeholderData: keepPreviousData });
  const pull = usePull(orders.refetch);

  return (
    <>
      <Stack.Screen options={{ title: 'Orders' }} />
      <PagedList
        emptyIcon="orders"
        failed={orders.isError}
        hasMore={orders.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => {
          if (!orders.isFetchingNextPage) {
            void orders.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void orders.refetch();
        }}
        render={(order) => (
          <ConsoleOrderLine
            menu={{
              title: `${order.code} · ${formatMoney(order.total)}`,
              cancel: 'Close',
              actions: [
                {
                  label: 'Open the event’s page',
                  icon: 'external',
                  onPress: () => {
                    void openBrowserAsync(`${WEB_URL}/e/${order.eventSlug}`, {
                      presentationStyle: WebBrowserPresentationStyle.PAGE_SHEET,
                    });
                  },
                },
              ],
            }}
            onOpen={(chosen) => {
              showMenu({
                title: `${chosen.code} · ${formatMoney(chosen.total)}`,
                message: [
                  `${chosen.buyerName}, ${chosen.buyerEmail}`,
                  `${ORDER_STATUS_LABELS[chosen.status]}, ${formatDateTime(chosen.paidAt, { timeZone: HOME_TIME_ZONE })}`,
                  `Mela’s fee ${formatMoney(chosen.platformFee)}`,
                  chosen.payment === null
                    ? 'Free, no payment'
                    : `${PAYMENT_PROVIDER_LABELS[chosen.payment.provider]} ${chosen.payment.reference}`,
                ].join('\n'),
                cancel: 'Close',
                actions: [
                  {
                    label: 'Open the event’s page',
                    onPress: () => {
                      void openBrowserAsync(`${WEB_URL}/e/${chosen.eventSlug}`, {
                        presentationStyle: WebBrowserPresentationStyle.PAGE_SHEET,
                      });
                    },
                  },
                ],
              });
            }}
            order={order}
          />
        )}
        rows={orders.data?.pages.flatMap(({ items }) => items)}
        summary={countWords(orders.data?.pages[0], 'order', 'orders')}
        top={
          <View className="gap-4">
            <ListSearch label="Code, buyer or payment" onChange={setSearch} value={search} />
            <Choice
              label="Show"
              onChange={(value) => {
                setStatus(value === EVERY ? null : value);
              }}
              options={[
                { value: EVERY, label: 'Every order' },
                ...ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] })),
              ]}
              value={status ?? EVERY}
            />
          </View>
        }
        words={{
          emptyTitle: 'No orders found',
          emptyHint: 'Try a code such as ML-AB12CD, a name or an email.',
          failed: 'The orders couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
