import type { PublicEventCard } from '@mela/contracts';
import { formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { useCompactTitle } from '@mela/native/ui/compact-bar';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { PressableFeedback } from 'heroui-native';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import type { AccountOrder } from '../../shared/account-orders';

import { EventPoster } from './event-cards';

type PlaceTitleProps = { name: string; onPress: () => void };

/**
 * Discover's large title is the place it shows, with a chevron, as DICE heads its feed with the
 * city: the one thing that changes everything under it is the first thing on the screen.
 */
export function PlaceTitle({ name, onPress }: PlaceTitleProps) {
  const t = useTranslations('discover');

  useCompactTitle(name);

  return (
    <PressableFeedback
      accessibilityHint={t('changePlace')}
      accessibilityLabel={t('placeLabel', { place: name })}
      accessibilityRole="button"
      animation={{ scale: { value: 0.98 } }}
      className="self-start pt-2"
      onPress={onPress}
    >
      <View className="flex-row items-center gap-2">
        <Text
          accessibilityRole="header"
          className="shrink text-[34px] font-bold leading-[41px] text-foreground"
          numberOfLines={1}
        >
          {name}
        </Text>
        <Icon name="chevronDown" size={20} tone="muted" weight="bold" />
      </View>
    </PressableFeedback>
  );
}

export type Chip = { id: string; label: string; icon?: IconName; onPress: () => void };

type ChipRowProps = { chips: readonly Chip[] };

/** Ways into the listing a thumb's reach apart, scrolling sideways past the page's margins. */
export function ChipRow({ chips }: ChipRowProps) {
  return (
    <ScrollView
      className="-mx-5"
      contentContainerClassName="gap-2 px-5"
      horizontal
      showsHorizontalScrollIndicator={false}
    >
      {chips.map(({ id, label, icon, onPress }) => (
        <PressableFeedback
          accessibilityRole="button"
          animation={{ scale: { value: 0.96 } }}
          key={id}
          onPress={onPress}
        >
          <View
            className="h-10 flex-row items-center gap-1.5 rounded-full bg-surface px-4"
            style={{ borderCurve: 'continuous' }}
          >
            {icon !== undefined && <Icon name={icon} size={15} tone="accent" />}
            <Text className="text-[15px] font-medium text-foreground">{label}</Text>
          </View>
        </PressableFeedback>
      ))}
    </ScrollView>
  );
}

type FeaturedShelfProps = {
  title: string;
  events: readonly PublicEventCard[];
  onOpen: (slug: string) => void;
  onPressIn: (slug: string) => void;
};

/**
 * Events Mela's staff chose (decision 787), a swipe apart: each poster most of the screen's width,
 * so the next one shows at the edge and says there's more.
 */
export function FeaturedShelf({ title, events, onOpen, onPressIn }: FeaturedShelfProps) {
  const { width: screen } = useWindowDimensions();
  const width = Math.min(Math.round(screen * 0.8), 360);
  const GAP = 14;

  if (events.length === 0) {
    return null;
  }

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-xl font-bold text-foreground">
        {title}
      </Text>
      <ScrollView
        className="-mx-5"
        contentContainerStyle={{ paddingHorizontal: 20, gap: GAP }}
        decelerationRate="fast"
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={width + GAP}
      >
        {events.map((event) => (
          <EventPoster
            event={event}
            key={event.id}
            onOpen={onOpen}
            onPressIn={onPressIn}
            width={width}
          />
        ))}
      </ScrollView>
    </View>
  );
}

type SoonTicketsProps = { order: AccountOrder; onOpen: () => void };

/**
 * The buyer's own event, today or about to start, above everything else: Discover is where the
 * app opens, and on the night the one thing they want is the ticket.
 */
export function SoonTickets({ order, onOpen }: SoonTicketsProps) {
  const t = useTranslations('discover');
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const time =
    order.startsAt === null
      ? null
      : formatTimeIn(order.startsAt, { timeZone: order.timezone, language });

  return (
    <PressableFeedback
      accessibilityHint={t('soonHint')}
      accessibilityRole="button"
      animation={{ scale: { value: 0.98 } }}
      onPress={onOpen}
    >
      <View
        className="flex-row items-center gap-3 rounded-3xl bg-accent-soft p-4"
        style={{ borderCurve: 'continuous' }}
      >
        <IconTile name="qr" size="lg" tone="accent" />
        <View className="flex-1 gap-0.5">
          <Text className="text-sm font-semibold text-accent-soft-foreground">
            {time === null ? t('soonTitle') : t('soonAt', { time })}
          </Text>
          <Text className="text-base font-semibold text-foreground" numberOfLines={2}>
            {order.eventName}
          </Text>
        </View>
        <Text className="text-[15px] font-semibold text-accent">{t('soonShow')}</Text>
      </View>
    </PressableFeedback>
  );
}
