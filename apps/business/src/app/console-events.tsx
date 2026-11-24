import { usePull } from '@mela/native/pull';
import { ListSearch, PagedList } from '@mela/native/ui/paged-list';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { countWords, EventLine } from '../features/console/console-lists';
import { eventsQuery, type EventFilter } from '../features/console/console-queries';
import { useEventActions, useEventMenu } from '../features/console/use-event-menu';
import { Choice } from '../shared/choice';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;

const FILTERS: readonly { value: EventFilter; label: string }[] = [
  { value: 'REVIEW', label: 'To review' },
  { value: 'PENDING', label: 'In review' },
  { value: 'APPROVED', label: 'Listed' },
  { value: 'REJECTED', label: 'Not listed' },
  { value: 'TAKEN_DOWN', label: 'Taken down' },
];

/**
 * The console's events (decision 1029): the review queue first, published events asking to be
 * listed, then each listing state and the ones taken down, found by name or place. An event opens
 * a menu: its page in the browser, and for an admin, listing it, not, or taking it down.
 */
export default function ConsoleEventsRoute() {
  const [filter, setFilter] = useState<EventFilter>('REVIEW');
  const [search, setSearch] = useState('');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const events = useInfiniteQuery({ ...eventsQuery(filter, q), placeholderData: keepPreviousData });
  const pull = usePull(events.refetch);
  const openMenu = useEventMenu();
  const actionsOf = useEventActions();

  return (
    <>
      <Stack.Screen options={{ title: 'Events' }} />
      <PagedList
        emptyIcon="event"
        failed={events.isError}
        hasMore={events.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={({ id }) => id}
        onMore={() => {
          if (!events.isFetchingNextPage) {
            void events.fetchNextPage();
          }
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void events.refetch();
        }}
        render={(event) => (
          <EventLine
            event={event}
            menu={{ title: event.name, cancel: 'Close', actions: actionsOf(event) }}
            onOpen={openMenu}
          />
        )}
        rows={events.data?.pages.flatMap(({ items }) => items)}
        summary={countWords(events.data?.pages[0], 'event', 'events')}
        top={
          <View className="gap-4">
            <ListSearch label="Search by name or place" onChange={setSearch} value={search} />
            <Choice label="Show" onChange={setFilter} options={FILTERS} value={filter} />
          </View>
        }
        words={{
          emptyTitle: filter === 'REVIEW' ? 'Nothing to review' : 'No events here',
          emptyHint:
            filter === 'REVIEW'
              ? 'Published events asking to be listed wait here.'
              : 'Try another state or search.',
          failed: 'The events couldn’t be read.',
          retry: 'Try again',
        }}
      />
    </>
  );
}
