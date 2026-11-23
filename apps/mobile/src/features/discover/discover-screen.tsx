import type { PublicEventCard } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { PagedList } from '@mela/native/ui/paged-list';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { AccountOrder } from '../../shared/account-orders';

import { ChipRow, FeaturedShelf, PlaceTitle, SoonTickets, type Chip } from './discover-parts';
import { EventRow } from './event-cards';

export type DiscoverScreenProps = {
  placeName: string;
  /** Staff's shelf for this place; empty hides it. */
  featured: readonly PublicEventCard[];
  /** Everything coming up here, soonest first; undefined until the first page arrives. */
  events: PublicEventCard[] | undefined;
  /** The buyer's own event today, if they have one. */
  soon: AccountOrder | null;
  chips: readonly Chip[];
  isError: boolean;
  hasMore: boolean;
  isRefreshing: boolean;
  /** Everywhere is already shown, so an empty place has nowhere wider to look. */
  isEverywhere: boolean;
  onMore: () => void;
  onRefresh: () => void;
  onRetry: () => void;
  onPlace: () => void;
  onEverywhere: () => void;
  onOpen: (slug: string) => void;
  onPressIn: (slug: string) => void;
  onSoon: (order: AccountOrder) => void;
};

/**
 * Discover, where Mela opens (doc 23's B3, decision 1038): the place as the title, the buyer's own
 * ticket when the night is theirs, ways into the listing by day, staff's featured shelf, then every
 * listed event here, soonest first, a page at a time.
 */
export function DiscoverScreen({
  placeName,
  featured,
  events,
  soon,
  chips,
  isError,
  hasMore,
  isRefreshing,
  isEverywhere,
  onMore,
  onRefresh,
  onRetry,
  onPlace,
  onEverywhere,
  onOpen,
  onPressIn,
  onSoon,
}: DiscoverScreenProps) {
  const t = useTranslations('discover');
  const words = useTranslations('common');

  return (
    <PagedList
      emptyAction={
        isEverywhere
          ? undefined
          : { label: t('lookEverywhere'), onPress: onEverywhere, icon: 'globe' }
      }
      emptyIcon="event"
      failed={isError}
      hasMore={hasMore}
      isRefreshing={isRefreshing}
      keyOf={(event) => event.id}
      onMore={onMore}
      onRefresh={onRefresh}
      onRetry={onRetry}
      render={(event) => <EventRow event={event} onOpen={onOpen} onPressIn={onPressIn} />}
      rows={events}
      rowsDrawThemselves
      skeleton={<RowsSkeleton isPlain rows={6} />}
      top={
        <View className="gap-6 pb-1">
          <PlaceTitle name={placeName} onPress={onPlace} />
          {soon !== null && (
            <SoonTickets
              onOpen={() => {
                onSoon(soon);
              }}
              order={soon}
            />
          )}
          <ChipRow chips={chips} />
          <FeaturedShelf
            events={featured}
            onOpen={onOpen}
            onPressIn={onPressIn}
            title={t('featured')}
          />
          {(events === undefined || events.length > 0) && (
            <Text accessibilityRole="header" className="text-xl font-bold text-foreground">
              {t('comingUp')}
            </Text>
          )}
        </View>
      }
      words={{
        emptyTitle: t('emptyTitle', { place: placeName }),
        emptyHint: t('emptyHint'),
        failed: t('loadFailed'),
        retry: words('retry'),
      }}
    />
  );
}
