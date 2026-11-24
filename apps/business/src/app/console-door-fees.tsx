import { formatMoney } from '@mela/i18n';
import { showMenu } from '@mela/native/action-menu';
import { usePull } from '@mela/native/pull';
import { Text } from '@mela/native/text';
import { PagedList } from '@mela/native/ui/paged-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';

import { DoorFeeLine, countWords } from '../features/console/console-lists';
import { doorFeesQuery } from '../features/console/console-queries';
import { useConsoleAction } from '../features/console/use-console-action';
import { useCurrentSession } from '../shared/session';

/**
 * Door fees owed (decision 1029): Mela's fee on each door sale, owed until a paid payout nets it
 * or the organiser pays Mela directly (decision 470), longest owed first. An admin records a
 * payment with the bank's reference once the money has reached Mela.
 */
export default function ConsoleDoorFeesRoute() {
  const { user } = useCurrentSession();
  const owed = useInfiniteQuery(doorFeesQuery);
  const pull = usePull(owed.refetch);
  const { item } = useConsoleAction();
  const isAdmin = user?.platformRole === 'ADMIN';

  return (
    <>
      <Stack.Screen options={{ title: 'Door fees owed' }} />
      <PagedList
        emptyIcon="card"
        failed={owed.isError}
        hasMore={owed.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ organization, currency }) => `${organization.id}:${currency}`}
        onMore={() => {
          if (!owed.isFetchingNextPage) {
            void owed.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void owed.refetch();
        }}
        render={(row) => (
          <DoorFeeLine
            onOpen={(chosen) => {
              const subject = `${chosen.organization.name} paid ${formatMoney(chosen.amount)}`;

              showMenu({
                title: `${chosen.organization.name} owes ${formatMoney(chosen.amount)}`,
                message: `For ${String(chosen.sales)} door ${chosen.sales === 1 ? 'sale' : 'sales'}.`,
                cancel: 'Close',
                actions: isAdmin
                  ? [
                      item('doorFeePaid', {
                        id: chosen.organization.id,
                        subject,
                        value: chosen.currency,
                      }),
                    ]
                  : [],
              });
            }}
            owed={row}
          />
        )}
        rows={owed.data?.pages.flatMap(({ items }) => items)}
        summary={countWords(owed.data?.pages[0], 'organisation owing', 'organisations owing')}
        top={
          <Text className="px-1 text-sm text-muted">
            A rupee organiser’s next paid payout settles its own. Record a payment only once money
            has reached Mela’s account.
          </Text>
        }
        words={{
          emptyTitle: 'Nothing owed',
          emptyHint: 'Mela’s fees on door sales that no payout has netted wait here.',
          failed: 'The door fees couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
