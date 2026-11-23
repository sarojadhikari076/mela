import type { PublicEventCard } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { PressableFeedback } from 'heroui-native';
import { View } from 'react-native';

import { EventImage } from '../../shared/event-image';
import { useCardDate, usePriceLine } from '../../shared/event-words';

type CardEvent = Pick<
  PublicEventCard,
  | 'id'
  | 'slug'
  | 'name'
  | 'startsAt'
  | 'timezone'
  | 'venueName'
  | 'city'
  | 'coverImageUrl'
  | 'fromPrice'
  | 'fromPaidPrice'
>;

const placeOf = ({ venueName, city }: Pick<CardEvent, 'venueName' | 'city'>) =>
  [venueName, city].filter(Boolean).join(' · ');

type EventCardProps = {
  event: CardEvent;
  onOpen: (slug: string) => void;
  /** Pressed in, before it's let go: the page starts loading a beat early. */
  onPressIn?: (slug: string) => void;
};

/**
 * A featured event, poster first, as a shelf shows it a swipe apart: its artwork at full width,
 * then when in the accent (it's what a buyer looks for first), the name, where, and from what
 * price, all-in. The words sit under the artwork rather than over it, so any cover stays legible.
 */
export function EventPoster({
  event,
  onOpen,
  onPressIn,
  width,
}: EventCardProps & { width: number }) {
  const cardDate = useCardDate();
  const priceLine = usePriceLine();
  const price = priceLine(event);

  return (
    <PressableFeedback
      accessibilityRole="button"
      animation={{ scale: { value: 0.98 } }}
      onPress={() => {
        onOpen(event.slug);
      }}
      onPressIn={() => onPressIn?.(event.slug)}
      style={{ width }}
    >
      <View className="gap-3">
        <EventImage
          className="aspect-[4/3] rounded-3xl"
          poster={{ seed: event.id, name: event.name }}
          url={event.coverImageUrl}
        />
        <View className="gap-1 px-0.5">
          <Text className="text-sm font-semibold text-accent">{cardDate(event)}</Text>
          <Text className="text-xl font-bold leading-[26px] text-foreground" numberOfLines={2}>
            {event.name}
          </Text>
          <Text className="text-sm text-muted" numberOfLines={1}>
            {placeOf(event)}
          </Text>
          {price !== null && <Text className="text-sm font-medium text-foreground">{price}</Text>}
        </View>
      </View>
    </PressableFeedback>
  );
}

/**
 * An event in a list, as DICE and Apple's TV app list one: a thumbnail of its artwork, then when,
 * the name over two lines at most, where, and its price. The whole row opens the event.
 */
export function EventRow({ event, onOpen, onPressIn }: EventCardProps) {
  const cardDate = useCardDate();
  const priceLine = usePriceLine();
  const price = priceLine(event);

  return (
    <PressableFeedback
      accessibilityRole="button"
      animation={{ scale: { value: 0.98 } }}
      onPress={() => {
        onOpen(event.slug);
      }}
      onPressIn={() => onPressIn?.(event.slug)}
    >
      <View className="flex-row items-center gap-4 py-2.5">
        <EventImage
          className="h-[76px] w-[104px] rounded-2xl"
          poster={{ seed: event.id }}
          url={event.coverImageUrl}
        />
        <View className="flex-1 gap-0.5">
          <Text className="text-[13px] font-semibold text-accent">{cardDate(event)}</Text>
          <Text
            className="text-base font-semibold leading-[21px] text-foreground"
            numberOfLines={2}
          >
            {event.name}
          </Text>
          <Text className="text-sm text-muted" numberOfLines={1}>
            {placeOf(event)}
          </Text>
          {price !== null && (
            <Text className="text-sm font-medium text-foreground" numberOfLines={1}>
              {price}
            </Text>
          )}
        </View>
      </View>
    </PressableFeedback>
  );
}
