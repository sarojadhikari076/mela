import { usePull } from '@mela/native/pull';
import { PagedList } from '@mela/native/ui/paged-list';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { EventRow } from '../features/discover/event-cards';
import { listingQuery, readListing } from '../features/discover/listing';
import { ListingTitle, useListingHeading } from '../features/discover/listing-title';
import { deviceTimeZone } from '../features/discover/place';
import { useOpenEvent } from '../features/discover/use-open-event';
import { citiesQuery, eventsQuery } from '../shared/public-events';

/**
 * A listing by its filters (decision 1038): a day chip from Discover, a kind from Search, or a
 * storefront link such as `/events?when=weekend&city=pokhara` opened in Mela. Its dates are whole
 * days in the city's own zone, else the phone's, as the storefront reads them.
 */
export default function EventsRoute() {
  const t = useTranslations('discover');
  const words = useTranslations('common');
  const language = useLocale();
  const params = useLocalSearchParams<Record<string, string>>();
  const listing = readListing(params);
  const cities = useQuery(citiesQuery);
  const city = cities.data?.find(({ slug }) => slug === listing.filters.city);
  const [now] = useState(() => new Date());
  const query = listingQuery(listing, { now, timeZone: city?.timezone ?? deviceTimeZone() });
  const events = useInfiniteQuery(eventsQuery(query));
  const pull = usePull(events.refetch);
  const open = useOpenEvent();
  const { title, detail } = useListingHeading(
    listing,
    city ? (language === 'ne' ? city.nameNe : city.name) : null,
  );

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <PagedList
        emptyIcon="event"
        failed={events.isError}
        hasMore={events.hasNextPage}
        isRefreshing={pull.isRefreshing}
        keyOf={(event) => event.id}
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
          <EventRow event={event} onOpen={open.onOpen} onPressIn={open.onPressIn} />
        )}
        rows={events.data?.pages.flatMap((page) => page.items)}
        rowsDrawThemselves
        skeleton={<RowsSkeleton isPlain rows={6} />}
        top={<ListingTitle detail={detail} title={title} />}
        words={{
          emptyTitle: t('noneTitle'),
          emptyHint: t('noneHint'),
          failed: t('loadFailed'),
          retry: words('retry'),
        }}
      />
    </>
  );
}
