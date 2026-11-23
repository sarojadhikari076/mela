import type { PlatformEvent } from '@mela/contracts';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';

import type { ConsoleAction } from '../features/console/console-actions';
import { EventLine } from '../features/console/console-lists';
import { eventsQuery, type EventFilter } from '../features/console/console-queries';
import { useConsoleAction } from '../features/console/use-console-action';
import { WEB_URL } from '../lib/config';
import { showMenu } from '../shared/action-menu';
import { Choice } from '../shared/choice';
import { ListSearch, PagedList } from '../shared/paged-list';
import { useCurrentSession } from '../shared/session';
import { usePull } from '../shared/use-pull';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;

const FILTERS: readonly { value: EventFilter; label: string }[] = [
  { value: 'REVIEW', label: 'To review' },
  { value: 'PENDING', label: 'In review' },
  { value: 'APPROVED', label: 'Listed' },
  { value: 'REJECTED', label: 'Not listed' },
  { value: 'TAKEN_DOWN', label: 'Taken down' },
];

/** What an admin can do to one event's listing; support only opens its page (decision 1029). */
function listingActions(event: PlatformEvent): ConsoleAction[] {
  return [
    ...(event.discovery === 'APPROVED' ? [] : (['list'] as const)),
    ...(event.discovery === 'REJECTED' ? [] : (['unlist'] as const)),
    event.takenDownAt === null ? 'takeDown' : 'restore',
  ];
}

/**
 * The console's events (decision 1029): the review queue first, published events asking to be
 * listed, then each listing state and the ones taken down, found by name or place. An event opens
 * a menu: its page in the browser, and for an admin, listing it, not, or taking it down.
 */
export default function ConsoleEventsRoute() {
  const { user } = useCurrentSession();
  const [filter, setFilter] = useState<EventFilter>('REVIEW');
  const [search, setSearch] = useState('');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const events = useInfiniteQuery({ ...eventsQuery(filter, q), placeholderData: keepPreviousData });
  const pull = usePull(events.refetch);
  const { item } = useConsoleAction();
  const isAdmin = user?.platformRole === 'ADMIN';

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
            onOpen={(chosen) => {
              showMenu({
                title: chosen.name,
                message: chosen.takedownReason ?? undefined,
                cancel: 'Close',
                actions: [
                  {
                    label: 'Open its page',
                    onPress: () => {
                      void openBrowserAsync(`${WEB_URL}/e/${chosen.slug}`, {
                        presentationStyle: WebBrowserPresentationStyle.PAGE_SHEET,
                      });
                    },
                  },
                  ...(isAdmin
                    ? listingActions(chosen).map((action) => item(action, chosen.id, chosen.name))
                    : []),
                ],
              });
            }}
          />
        )}
        rows={events.data?.pages.flatMap(({ items }) => items)}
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
