import { REFUND_BY_HAND_DAYS } from '@mela/contracts';
import { formatMoney, PAYMENT_PROVIDER_LABELS } from '@mela/i18n';
import { showMenu } from '@mela/native/action-menu';
import { usePull } from '@mela/native/pull';
import { Text } from '@mela/native/text';
import { PagedList } from '@mela/native/ui/paged-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { RefundLine, countWords } from '../features/console/console-lists';
import { refundsQuery } from '../features/console/console-queries';
import { useConsoleAction } from '../features/console/use-console-action';
import { Choice } from '../shared/choice';
import { useCurrentSession } from '../shared/session';

type RefundView = 'waiting' | 'done';

/**
 * Refunds to send (decision 1029): eSewa refunds, and part of a Khalti payment, sent by a person
 * from the wallet's merchant portal (decision 465), oldest first. A refund's menu says what to
 * look up there, the payment's reference and the buyer, and an admin marks it sent with the
 * wallet's reference, or not sent with a reason.
 */
export default function ConsoleRefundsRoute() {
  const { user } = useCurrentSession();
  const [view, setView] = useState<RefundView>('waiting');
  const refunds = useInfiniteQuery(refundsQuery(view));
  const pull = usePull(refunds.refetch);
  const { item } = useConsoleAction();
  const isAdmin = user?.platformRole === 'ADMIN';

  return (
    <>
      <Stack.Screen options={{ title: 'Refunds to send' }} />
      <PagedList
        emptyIcon="refund"
        failed={refunds.isError}
        hasMore={refunds.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => {
          if (!refunds.isFetchingNextPage) {
            void refunds.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void refunds.refetch();
        }}
        render={(refund) => (
          <RefundLine
            onOpen={(chosen) => {
              const subject = `${formatMoney(chosen.amount)} back for ${chosen.order.code}`;
              const wallet = PAYMENT_PROVIDER_LABELS[chosen.provider];

              showMenu({
                title: subject,
                message: [
                  `${wallet} payment ${chosen.paymentReference}`,
                  `${chosen.buyer.name}, ${chosen.buyer.phone || chosen.buyer.email}`,
                  chosen.handReference === null ? null : `Refund ${chosen.handReference}`,
                  chosen.failureReason,
                ]
                  .filter((line) => line !== null)
                  .join('\n'),
                cancel: 'Close',
                actions:
                  isAdmin && chosen.status === 'PENDING'
                    ? [
                        item('refundSent', { id: chosen.id, subject }),
                        item('refundFailed', { id: chosen.id, subject }),
                      ]
                    : [],
              });
            }}
            refund={refund}
          />
        )}
        rows={refunds.data?.pages.flatMap(({ items }) => items)}
        summary={countWords(refunds.data?.pages[0], 'refund', 'refunds')}
        top={
          <View className="gap-3">
            <Choice
              label="Show"
              onChange={setView}
              options={[
                { value: 'waiting', label: 'Waiting' },
                { value: 'done', label: 'Done' },
              ]}
              value={view}
            />
            <Text className="px-1 text-sm text-muted">
              {`Sent from the wallet’s merchant portal. Nepal gives ${String(REFUND_BY_HAND_DAYS)} days.`}
            </Text>
          </View>
        }
        words={{
          emptyTitle: view === 'waiting' ? 'No refunds to send' : 'None done yet',
          emptyHint:
            view === 'waiting'
              ? 'eSewa refunds, and part of a Khalti payment, wait here for someone to send.'
              : 'Refunds marked sent or not sent appear here.',
          failed: 'The refunds couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
