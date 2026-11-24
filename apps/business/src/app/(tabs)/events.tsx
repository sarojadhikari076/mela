import { roleCan } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import {
  eventListQuery,
  salesByEventQuery,
  type EventStatus,
} from '../../features/events/events-query';
import { EventsScreen } from '../../features/events/events-screen';
import { useEventLineActions } from '../../features/events/use-event-line-actions';
import { useActiveOrganisation } from '../../shared/organisations';
import { HeaderAction, TabHeader } from '../../shared/tab-header';
import { useSettled } from '../../shared/use-settled';

const SEARCH_DELAY_MS = 300;

/** The Events tab (doc 23's M5): the organisation's events and what each has sold. */
export default function EventsRoute() {
  const t = useTranslations('events');
  const words = useTranslations('eventSetup');
  const router = useRouter();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  // A new event is a draft only the roles that can change events may make (decision 1023).
  const canCreate = organisation !== null && roleCan(organisation.role, 'write', 'Event');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<EventStatus | null>(null);
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  // A new search or status keeps the last list on screen until its own arrives, so nothing blanks.
  const events = useInfiniteQuery({
    ...eventListQuery(organizationId, q, status),
    enabled,
    placeholderData: keepPreviousData,
  });
  const sales = useQuery({ ...salesByEventQuery(organizationId), enabled });
  const lineActions = useEventLineActions(organisation?.role);
  const firstPage = events.data?.pages[0];
  const pull = usePull(() => Promise.all([events.refetch(), sales.refetch()]));

  return (
    <EventsScreen
      actions={lineActions}
      counts={firstPage?.counts}
      events={events.data?.pages.flatMap(({ items }) => items)}
      failed={events.isError}
      hasMore={events.hasNextPage}
      header={
        <TabHeader
          action={
            canCreate && (
              <HeaderAction
                icon="add"
                label={words('newEvent')}
                onPress={() => {
                  router.push('/event-new');
                }}
              />
            )
          }
          title={t('tab')}
        />
      }
      isRefreshing={pull.isRefreshing}
      isTotalCapped={firstPage?.isTotalCapped}
      total={firstPage?.total}
      onMore={() => {
        if (!events.isFetchingNextPage) {
          void events.fetchNextPage();
        }
      }}
      onOpen={(eventId) => {
        router.push({ pathname: '/event/[id]', params: { id: eventId } });
      }}
      onRefresh={pull.onRefresh}
      onRetry={() => {
        void events.refetch();
      }}
      onSearch={setSearch}
      onStatus={setStatus}
      sales={sales.data}
      search={search}
      status={status}
    />
  );
}
