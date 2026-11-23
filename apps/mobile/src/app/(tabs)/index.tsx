import { usePull } from '@mela/native/pull';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { DiscoverScreen } from '../../features/discover/discover-screen';
import { DAY_CHIPS, listingParams } from '../../features/discover/listing';
import { featuredIn, placeQuery } from '../../features/discover/place';
import { usePlaceName } from '../../features/discover/place-name';
import { choosePlace, useDiscoverPlace } from '../../features/discover/place-store';
import { soonOrder } from '../../features/discover/soon-order';
import { useOpenEvent } from '../../features/discover/use-open-event';
import { accountOrdersQuery } from '../../shared/account-orders';
import { citiesQuery, eventsQuery } from '../../shared/public-events';
import { useCurrentSession } from '../../shared/session';

/** Staff's shelf holds at most a dozen (decision 787). */
const FEATURED = 12;

/** Discover: the place's listing, its featured shelf, and the buyer's own ticket tonight. */
export default function DiscoverRoute() {
  const t = useTranslations('discover');
  const router = useRouter();
  const { isSignedIn } = useCurrentSession();
  const cities = useQuery(citiesQuery);
  const place = useDiscoverPlace(cities.data, cities.isError);
  const where = place === null ? {} : placeQuery(place);
  const events = useInfiniteQuery({ ...eventsQuery(where), enabled: place !== null });
  const featured = useInfiniteQuery({
    ...eventsQuery({ featured: 'true' }, FEATURED),
    enabled: place !== null,
  });
  const orders = useQuery({ ...accountOrdersQuery, enabled: isSignedIn });
  const pull = usePull(async () => {
    await Promise.all([events.refetch(), featured.refetch(), orders.refetch()]);
  });
  const [now] = useState(Date.now);
  const placeName = usePlaceName(place);
  const open = useOpenEvent();
  const listing = (change: Parameters<typeof listingParams>[0]) => {
    router.push({
      pathname: '/events',
      params: listingParams(change, place ?? { kind: 'everywhere' }),
    });
  };

  return (
    <DiscoverScreen
      chips={[
        ...DAY_CHIPS.map((when) => ({
          id: when,
          label: t(`when.${when}`),
          onPress: () => {
            listing({ when });
          },
        })),
        {
          id: 'free',
          label: t('freeChip'),
          icon: 'sparkles',
          onPress: () => {
            listing({ price: 'free' });
          },
        },
      ]}
      events={events.data?.pages.flatMap((page) => page.items)}
      featured={place === null ? [] : featuredIn(place, featured.data?.pages[0]?.items ?? [])}
      hasMore={events.hasNextPage}
      isError={events.isError}
      isEverywhere={place?.kind === 'everywhere'}
      isRefreshing={pull.isRefreshing}
      onEverywhere={() => {
        choosePlace({ kind: 'everywhere' });
      }}
      onMore={() => {
        if (!events.isFetchingNextPage) {
          void events.fetchNextPage();
        }
      }}
      onOpen={open.onOpen}
      onPlace={() => {
        router.push('/place');
      }}
      onPressIn={open.onPressIn}
      onRefresh={pull.onRefresh}
      onRetry={() => {
        void events.refetch();
      }}
      onSoon={({ code, token }) => {
        router.push({ pathname: '/order/[code]', params: { code, token } });
      }}
      placeName={placeName}
      soon={isSignedIn && orders.data ? soonOrder(orders.data, now) : null}
    />
  );
}
