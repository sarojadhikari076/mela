import { roleCan } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { eventQuery } from '../features/events/events-query';
import { AttendeesScreen } from '../features/orders/attendees-screen';
import { attendeesQuery } from '../features/orders/orders-query';
import { useActiveOrganisation } from '../shared/organisations';
import { useCsvShare } from '../shared/pdf';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;

/** An event › Attendees (decision 1023): its ticket holders, each opening its order, and the CSV. */
export default function EventAttendeesRoute() {
  const t = useTranslations('attendees');
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();
  const orgId = organisation?.id ?? '';
  const [search, setSearch] = useState('');
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  // A new search keeps the last list on screen until its own arrives, so nothing blanks (1015).
  const attendees = useInfiniteQuery({
    ...attendeesQuery(orgId, eventId, q),
    enabled: organisation !== null,
    placeholderData: keepPreviousData,
  });
  // Read already by the event page this opens from, so the file can be named for it.
  const event = useQuery({ ...eventQuery(orgId, eventId), enabled: organisation !== null });
  const pull = usePull(attendees.refetch);
  const csv = useCsvShare(t('shareFailed'));

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <AttendeesScreen
        attendees={attendees.data?.pages.flatMap(({ items }) => items)}
        failed={attendees.isError}
        hasMore={attendees.hasNextPage}
        isRefreshing={pull.isRefreshing}
        isSharing={csv.isBusy}
        onChangeHolder={
          organisation !== null && roleCan(organisation.role, 'write', 'Order')
            ? (attendee) => {
                router.push({
                  pathname: '/order-holder',
                  params: { orderId: attendee.orderId, ticketId: attendee.id },
                });
              }
            : undefined
        }
        onEmail={(email) => {
          void openURL(`mailto:${email}`);
        }}
        onMore={() => {
          if (!attendees.isFetchingNextPage) {
            void attendees.fetchNextPage();
          }
        }}
        onOpen={(orderId) => {
          router.push({ pathname: '/order/[id]', params: { id: orderId } });
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void attendees.refetch();
        }}
        onSearch={setSearch}
        onShare={() => {
          void csv.share({
            path: `/v1/organizations/${orgId}/events/${eventId}/attendees/export`,
            folder: 'attendees',
            // Named for the event, so two events' lists in Files aren't told apart by a date alone.
            fileName: `${event.data?.slug ?? 'mela'}-attendees.csv`,
          });
        }}
        search={search}
        total={attendees.data?.pages[0]}
      />
    </>
  );
}
