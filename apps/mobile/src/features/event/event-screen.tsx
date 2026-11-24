import type { PublicEvent } from '@mela/contracts';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { HeroSkeleton } from '@mela/native/ui/skeletons';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { EventImage } from '../../shared/event-image';

import { BUY_BAR_HEIGHT, BuyBar } from './buy-bar';
import { About, EventFacts, EventHeading, Lineup, Organiser, Refunds } from './event-parts';
import type { Sale } from './event-sale';

export type EventScreenProps = {
  event: PublicEvent | undefined;
  sale: Sale | undefined;
  isGone: boolean;
  isError: boolean;
  isHolding: boolean;
  onRetry: () => void;
  onBuy: () => void;
  onWhere: () => void;
  onOrganiser: () => void;
  onArtist: (slug: string) => void;
};

/**
 * An event's page (doc 23's B3, decision 1038), as DICE and the storefront lay one out on a phone:
 * the artwork edge to edge under a see-through bar, when in the accent, the name and who's putting
 * it on; then when and where, who's on, what it is, refunds and the organiser; with Get tickets in
 * a bar that stays at the foot, all-in, so the price is never a scroll away.
 */
export function EventScreen({
  event,
  sale,
  isGone,
  isError,
  isHolding,
  onRetry,
  onBuy,
  onWhere,
  onOrganiser,
  onArtist,
}: EventScreenProps) {
  const t = useTranslations('event');
  const words = useTranslations('common');
  const { width } = useWindowDimensions();

  if (event === undefined) {
    return (
      // The poster's bones from the top, under the see-through bar, where the page will land; a
      // gone or unread event says so in the middle (decision 1080).
      <View
        className={
          isGone || isError
            ? 'flex-1 justify-center bg-background px-5'
            : 'flex-1 bg-background px-5 pt-28'
        }
      >
        {isGone ? (
          <EmptyState description={t('goneBody')} icon="event" title={t('goneTitle')} />
        ) : isError ? (
          <ErrorState onRetry={onRetry} retry={words('retry')} title={t('loadFailed')} />
        ) : (
          <HeroSkeleton />
        )}
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{ paddingBottom: BUY_BAR_HEIGHT + 48 }}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
      >
        {/* The name is the page's heading just below, so the poster is its colours alone. */}
        <EventImage
          isPriority
          poster={{ seed: event.id }}
          style={{ width, height: Math.round((width * 4) / 5) }}
          url={event.coverImageUrl}
        />
        <View className="gap-7 px-5 pt-5">
          <EventHeading event={event} onOrganiser={onOrganiser} />
          <EventFacts event={event} onWhere={onWhere} />
          <Lineup event={event} onArtist={onArtist} />
          <About event={event} />
          <Refunds event={event} />
          <Organiser event={event} onOpen={onOrganiser} />
        </View>
      </ScrollView>
      <BuyBar isHolding={isHolding} onBuy={onBuy} sale={sale} timeZone={event.timezone} />
    </View>
  );
}
