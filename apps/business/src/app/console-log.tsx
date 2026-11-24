import { usePull } from '@mela/native/pull';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { countWords } from '../features/console/console-lists';
import { HistoryEntry } from '../features/console/history-list';
import { logQuery, type LogFilter } from '../features/console/platform-queries';
import { Choice } from '../shared/choice';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;
const EVERYTHING = 'ALL';

const FILTERS = [
  { value: EVERYTHING, label: 'Everything' },
  { value: 'ORGANIZATION', label: 'Organisations' },
  { value: 'EVENT', label: 'Events' },
  { value: 'USER', label: 'People' },
  { value: 'SYSTEM', label: 'Mela itself' },
] as const;

/**
 * The platform log (decision 1032): everything Mela's staff did, newest first, each with its
 * reason, found by who did it or what to, and narrowed to what it was done to.
 */
export default function ConsoleLogRoute() {
  const [target, setTarget] = useState<LogFilter | null>(null);
  const [search, setSearch] = useState('');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const log = useInfiniteQuery({ ...logQuery(target, q), placeholderData: keepPreviousData });
  const pull = usePull(log.refetch);

  return (
    <>
      <Stack.Screen options={{ title: 'Platform log' }} />
      <PagedList
        emptyIcon="history"
        failed={log.isError}
        hasMore={log.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => {
          if (!log.isFetchingNextPage) {
            void log.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void log.refetch();
        }}
        render={(entry) => (
          // In line with the search above, as a plain list's rows sit 20 in.
          <View className="px-1">
            <HistoryEntry entry={entry} />
          </View>
        )}
        rows={log.data?.pages.flatMap(({ items }) => items)}
        summary={countWords(log.data?.pages[0], 'entry', 'entries')}
        top={
          <View className="gap-4">
            <ListSearch label="Who, or what to" onChange={setSearch} value={search} />
            <Choice
              label="Show"
              onChange={(value) => {
                setTarget(value === EVERYTHING ? null : value);
              }}
              options={FILTERS}
              value={target ?? EVERYTHING}
            />
          </View>
        }
        words={{
          emptyTitle: 'Nothing here',
          emptyHint: 'What staff do in the console is written here.',
          failed: 'The log couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
