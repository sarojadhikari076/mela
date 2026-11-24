import { ORGANIZER_CHECK_STATUSES, type OrganizerCheckStatus } from '@mela/contracts';
import { CHECK_STATUS_LABELS } from '@mela/i18n';
import { usePull } from '@mela/native/pull';
import { PagedList } from '@mela/native/ui/paged-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';

import { CheckLine, countWords } from '../features/console/console-lists';
import { checksQuery } from '../features/console/console-queries';
import { Choice } from '../shared/choice';

const EVERYTHING = 'ALL';

/**
 * The console's organiser checks (decision 1029): identity and bank details organisers send before
 * Mela pays them in rupees (decision 464), waiting first and oldest first, each opening its page.
 */
export default function ConsoleChecksRoute() {
  const router = useRouter();
  const [status, setStatus] = useState<OrganizerCheckStatus | null>('SUBMITTED');
  const checks = useInfiniteQuery(checksQuery(status));
  const pull = usePull(checks.refetch);

  return (
    <>
      <Stack.Screen options={{ title: 'Organiser checks' }} />
      <PagedList
        emptyIcon="shield"
        failed={checks.isError}
        hasMore={checks.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ organization }) => organization.id}
        onMore={() => {
          if (!checks.isFetchingNextPage) {
            void checks.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void checks.refetch();
        }}
        render={(check) => (
          <CheckLine
            check={check}
            isStateShown={status === null}
            onOpen={({ organization }) => {
              router.push({ pathname: '/console-check', params: { id: organization.id } });
            }}
          />
        )}
        rows={checks.data?.pages.flatMap(({ items }) => items)}
        summary={countWords(checks.data?.pages[0], 'check', 'checks')}
        top={
          <Choice
            label="Show"
            onChange={(value) => {
              setStatus(value === EVERYTHING ? null : value);
            }}
            options={[
              ...ORGANIZER_CHECK_STATUSES.filter((value) => value !== 'DRAFT').map((value) => ({
                value,
                label: CHECK_STATUS_LABELS[value],
              })),
              { value: EVERYTHING, label: 'Everything sent' },
            ]}
            value={status ?? EVERYTHING}
          />
        }
        words={{
          emptyTitle: status === 'SUBMITTED' ? 'Nothing waiting' : 'No checks here',
          emptyHint:
            status === 'SUBMITTED'
              ? 'Checks organisers send before rupee payouts wait here.'
              : 'Try another state.',
          failed: 'The checks couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
