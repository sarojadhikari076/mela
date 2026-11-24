import { roleCan, type EventView, type GuestStatus } from '@mela/contracts';
import { usePull } from '@mela/native/pull';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { openURL } from 'expo-linking';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { eventQuery } from '../features/events/events-query';
import { guestListQuery } from '../features/guests/guests-query';
import { GuestsScreen } from '../features/guests/guests-screen';
import { useRevokeGuest } from '../features/guests/use-revoke-guest';
import { entryTickets, eventTicketsQuery } from '../shared/event-running';
import { useActiveOrganisation } from '../shared/organisations';
import { useSettled } from '../shared/use-settled';

const SEARCH_DELAY_MS = 300;

/** Guests can still be added while the event is ahead, and neither cancelled nor archived. */
const isStillOpen = (event: Pick<EventView, 'status' | 'endsAt'>) =>
  event.status !== 'CANCELLED' &&
  event.status !== 'ARCHIVED' &&
  Date.parse(event.endsAt) > Date.now();

/** An event's guest list (doc 23's M5). A guest opens in a sheet, or as their order to read. */
export default function EventGuestsRoute() {
  const t = useTranslations('guests');
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { organisation } = useActiveOrganisation();
  const organizationId = organisation?.id ?? '';
  const enabled = organisation !== null;
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<GuestStatus | null>(null);
  const q = useSettled(search.trim(), SEARCH_DELAY_MS);
  const guests = useInfiniteQuery({
    ...guestListQuery(organizationId, eventId, q, status),
    enabled,
    // A new search or status keeps the last answer on screen until its own arrives (1015).
    placeholderData: keepPreviousData,
  });
  const event = useQuery({ ...eventQuery(organizationId, eventId), enabled });
  const tickets = useQuery({ ...eventTicketsQuery(organizationId, eventId), enabled });
  const pull = usePull(() => Promise.all([guests.refetch(), event.refetch(), tickets.refetch()]));
  const canEdit = organisation !== null && roleCan(organisation.role, 'write', 'Guest');
  const revoke = useRevokeGuest(organizationId, eventId, canEdit);
  const canAdd =
    canEdit &&
    event.data !== undefined &&
    isStillOpen(event.data) &&
    entryTickets(tickets.data ?? []).length > 0;

  return (
    <>
      <Stack.Screen options={{ title: t('title') }} />
      <GuestsScreen
        canAdd={canAdd}
        failed={guests.isError}
        guests={guests.data?.pages.flatMap(({ items }) => items)}
        hasMore={guests.hasNextPage}
        isRefreshing={pull.isRefreshing}
        onAdd={() => {
          router.push({ pathname: '/event-guest', params: { eventId } });
        }}
        onEmail={(email) => {
          void openURL(`mailto:${email}`);
        }}
        onImport={() => {
          router.push({ pathname: '/guest-import', params: { eventId } });
        }}
        onMore={() => {
          if (!guests.isFetchingNextPage) {
            void guests.fetchNextPage();
          }
        }}
        onOpen={(guest) => {
          // Every guest is an order: a role that can't change guests reads it there.
          router.push(
            canEdit
              ? { pathname: '/event-guest', params: { eventId, guestId: guest.id } }
              : { pathname: '/order/[id]', params: { id: guest.id } },
          );
        }}
        onOpenOrder={(guest) => {
          router.push({ pathname: '/order/[id]', params: { id: guest.id } });
        }}
        onRefresh={pull.onRefresh}
        onRetry={() => {
          void guests.refetch();
        }}
        onRevoke={revoke}
        onSearch={setSearch}
        onStatus={setStatus}
        placesGiven={guests.data?.pages[0]?.activeTickets}
        search={search}
        status={status}
        total={guests.data?.pages[0]}
      />
    </>
  );
}
