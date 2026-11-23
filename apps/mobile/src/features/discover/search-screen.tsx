import { CATEGORY_SLUGS } from '@mela/buyer-core';
import { EVENT_TYPES, type EventType, type PublicEventCard } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { Icon, type IconName } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { PressableFeedback } from 'heroui-native';
import { ScrollView, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { EventRow } from './event-cards';

/** Each kind of event as Search browses it, with the icon iOS and Android would draw for it. */
const CATEGORY_ICONS: Record<EventType, IconName> = {
  GIG: 'gig',
  FESTIVAL: 'festival',
  CLUB_NIGHT: 'clubNight',
  THEATRE: 'theatre',
  COMMUNITY: 'community',
  SPORT: 'sport',
  CONFERENCE: 'conference',
  OTHER: 'ticket',
};

/** Browsed in this order, by what Mela's buyers go to most (doc 01). */
const BROWSED = [
  'GIG',
  'FESTIVAL',
  'CLUB_NIGHT',
  'THEATRE',
  'COMMUNITY',
  'SPORT',
  'CONFERENCE',
] as const;

type BrowseProps = {
  recent: readonly string[];
  onRecent: (query: string) => void;
  onClearRecent: () => void;
  onCategory: (category: EventType) => void;
  onFree: () => void;
};

type TileProps = { icon: IconName; label: string; onPress: () => void };

/** One way into the listing, a tile two to a row. */
function BrowseTile({ icon, label, onPress }: TileProps) {
  return (
    <PressableFeedback
      accessibilityRole="button"
      animation={{ scale: { value: 0.97 } }}
      className="min-w-[44%] flex-1"
      onPress={onPress}
    >
      <View
        className="h-[88px] justify-between rounded-3xl bg-surface p-4"
        style={{ borderCurve: 'continuous' }}
      >
        <Icon name={icon} size={24} tone="accent" />
        <Text className="text-base font-semibold text-foreground" numberOfLines={1}>
          {label}
        </Text>
      </View>
    </PressableFeedback>
  );
}

/**
 * Before anything is typed (decision 1038): the last few searches, then every kind of event as a
 * tile, two to a row, as Apple Music and the App Store open their search.
 */
export function Browse({ recent, onRecent, onClearRecent, onCategory, onFree }: BrowseProps) {
  const t = useTranslations('search');
  const words = useTranslations('discover');

  return (
    <ScrollView
      contentContainerClassName="gap-7 px-5 pb-10 pt-2"
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
    >
      {recent.length > 0 && (
        <Section action={{ label: t('clear'), onPress: onClearRecent }} title={t('recent')}>
          <ListCard inset="leading" look="inset">
            {recent.map((query) => (
              <ListRow
                key={query}
                leading={<IconTile name="history" />}
                onPress={() => {
                  onRecent(query);
                }}
                title={query}
              />
            ))}
          </ListCard>
        </Section>
      )}
      <Section title={t('browse')}>
        <View className="flex-row flex-wrap gap-3">
          {BROWSED.filter((category) => EVENT_TYPES.includes(category)).map((category) => (
            <BrowseTile
              icon={CATEGORY_ICONS[category]}
              key={category}
              label={words(`category.${CATEGORY_SLUGS[category]}`)}
              onPress={() => {
                onCategory(category);
              }}
            />
          ))}
          <BrowseTile icon="sparkles" label={words('freeChip')} onPress={onFree} />
        </View>
      </Section>
    </ScrollView>
  );
}

type ResultsProps = {
  query: string;
  events: readonly PublicEventCard[] | undefined;
  isError: boolean;
  onRetry: () => void;
  onOpen: (slug: string) => void;
  onPressIn: (slug: string) => void;
};

/** What the typed words find, every listed event in every place, soonest first. */
export function Results({ query, events, isError, onRetry, onOpen, onPressIn }: ResultsProps) {
  const t = useTranslations('search');
  const words = useTranslations('common');

  return (
    <ScrollView
      contentContainerClassName="px-5 pb-10 pt-2"
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
    >
      {events === undefined ? (
        isError ? (
          <ErrorState onRetry={onRetry} retry={words('retry')} title={t('failed')} />
        ) : (
          <RowsSkeleton isPlain rows={5} />
        )
      ) : events.length === 0 ? (
        <EmptyState description={t('noneHint')} icon="search" title={t('noneTitle', { query })} />
      ) : (
        events.map((event) => (
          <EventRow event={event} key={event.id} onOpen={onOpen} onPressIn={onPressIn} />
        ))
      )}
    </ScrollView>
  );
}
