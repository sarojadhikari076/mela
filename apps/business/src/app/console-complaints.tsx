import { usePull } from '@mela/native/pull';
import { PagedList } from '@mela/native/ui/paged-list';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';

import { ComplaintLine, countWords } from '../features/console/console-lists';
import { complaintsQuery, type ComplaintFilter } from '../features/console/console-queries';
import { Choice } from '../shared/choice';

const FILTERS: readonly { value: ComplaintFilter; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'mine', label: 'Mine' },
  { value: 'resolved', label: 'Resolved' },
];

/**
 * Complaints buyers and organisers send Mela (decision 501), which the law gives 15 days to
 * answer: open, overdue, one's own, or resolved, each opening its thread.
 */
export default function ConsoleComplaintsRoute() {
  const router = useRouter();
  const [filter, setFilter] = useState<ComplaintFilter>('open');
  const complaints = useInfiniteQuery(complaintsQuery(filter));
  const pull = usePull(complaints.refetch);

  return (
    <>
      <Stack.Screen options={{ title: 'Complaints' }} />
      <PagedList
        emptyIcon="message"
        failed={complaints.isError}
        hasMore={complaints.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => {
          if (!complaints.isFetchingNextPage) {
            void complaints.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void complaints.refetch();
        }}
        render={(complaint) => (
          <ComplaintLine
            complaint={complaint}
            onOpen={({ id }) => {
              router.push({ pathname: '/console-complaint', params: { id } });
            }}
          />
        )}
        rows={complaints.data?.pages.flatMap(({ items }) => items)}
        summary={countWords(complaints.data?.pages[0], 'complaint', 'complaints')}
        top={<Choice label="Show" onChange={setFilter} options={FILTERS} value={filter} />}
        words={{
          emptyTitle: filter === 'resolved' ? 'None resolved yet' : 'No complaints here',
          emptyHint:
            filter === 'open'
              ? 'Complaints sent from Mela’s contact page wait here.'
              : 'Try another view.',
          failed: 'The complaints couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
