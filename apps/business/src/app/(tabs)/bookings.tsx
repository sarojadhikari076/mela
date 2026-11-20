import { roleCan } from '@mela/contracts';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Button } from 'heroui-native';
import { useEffect, useState } from 'react';
import { useTranslations } from 'use-intl';

import {
  bookingsQuery,
  venueSetupQuery,
  type BookingsFilter,
} from '../../features/bookings/bookings-query';
import { BookingsScreen } from '../../features/bookings/bookings-screen';
import { OfflineNotice } from '../../shared/offline-notice';
import { useActiveOrganisation } from '../../shared/organisations';
import { namesOf } from '../../shared/slot-text';
import { TabHeader } from '../../shared/tab-header';

/** How long typing pauses before the list is searched again. */
const SEARCH_PAUSE_MS = 300;

/** A venue's bookings tab (decision 997). Hidden for any other organisation. */
export default function BookingsRoute() {
  const { organisation, isVenue } = useActiveOrganisation();

  if (!organisation || !isVenue) {
    return null;
  }

  return (
    <VenueBookings
      canWrite={roleCan(organisation.role, 'write', 'Booking')}
      key={organisation.id}
      organizationId={organisation.id}
    />
  );
}

type VenueBookingsProps = { organizationId: string; canWrite: boolean };

function VenueBookings({ organizationId, canWrite }: VenueBookingsProps) {
  const t = useTranslations('bookings.list');
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<BookingsFilter>({ q: '', status: null });
  const [isPulling, setIsPulling] = useState(false);
  const list = useInfiniteQuery({
    ...bookingsQuery(organizationId, filter),
    // A new search keeps the last answer on screen until its own arrives, rather than a spinner.
    placeholderData: keepPreviousData,
  });
  const setup = useQuery(venueSetupQuery(organizationId));
  const q = search.trim();

  useEffect(() => {
    const pause = setTimeout(() => {
      setFilter((before) => (before.q === q ? before : { ...before, q }));
    }, SEARCH_PAUSE_MS);

    return () => {
      clearTimeout(pause);
    };
  }, [q]);

  return (
    <BookingsScreen
      failed={list.isError}
      filter={filter}
      header={
        <TabHeader
          action={
            canWrite && (
              <Button
                onPress={() => {
                  router.push('/enquiry');
                }}
                size="sm"
              >
                {t('logEnquiry')}
              </Button>
            )
          }
          title={t('title')}
        />
      }
      isLoadingMore={list.isFetchingNextPage}
      isRefreshing={isPulling}
      names={namesOf(setup.data ?? { halls: [], shifts: [] })}
      notices={<OfflineNotice updatedAt={list.dataUpdatedAt} />}
      onLoadMore={() => {
        if (list.hasNextPage && !list.isFetchingNextPage) {
          void list.fetchNextPage();
        }
      }}
      onOpen={(bookingId) => {
        router.push({ pathname: '/booking/[id]', params: { id: bookingId } });
      }}
      onRefresh={() => {
        setIsPulling(true);
        void Promise.all([list.refetch(), setup.refetch()]).finally(() => {
          setIsPulling(false);
        });
      }}
      onRetry={() => {
        void list.refetch();
      }}
      onSearch={setSearch}
      onStatus={(status) => {
        setFilter((before) => ({ ...before, status }));
      }}
      pages={list.data?.pages}
      search={search}
    />
  );
}
