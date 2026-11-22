import { dateLeafIn, formatTimeIn } from '@mela/i18n';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { DateTile } from '@mela/native/ui/date-tile';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import type { IconName } from '@mela/native/ui/icon';
import { Reveal } from '@mela/native/ui/reveal';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import type { UseQueryResult } from '@tanstack/react-query';
import { useThemeColor } from 'heroui-native';
import { RefreshControl, ScrollView } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { usePull } from './use-pull';

/** What a list of events says, in its own feature's words. */
export type EventListWords = {
  heading: string;
  failed: string;
  retry: string;
  empty: string;
  emptyBody: string;
};

type Listed = { id: string; name: string; startsAt: string; timezone: string };

export type EventListScreenProps<Event extends Listed> = {
  /** Undefined until the API has answered. */
  events: Event[] | undefined;
  failed: boolean;
  isRefreshing: boolean;
  words: EventListWords;
  /** What a row says after the time: where, or what is left to sell. */
  describe: (event: Event) => string;
  /** What an empty list's tile shows: the door's scanner, or the box office's counter. */
  emptyIcon: IconName;
  onRefresh: () => void;
  onRetry: () => void;
  onOpen: (event: Event) => void;
};

/**
 * A list's answers from its query, pulled down or retried to read again, in the words of the
 * feature it belongs to: the door's, or the box office's.
 */
export function useEventList<Event extends Listed>(
  query: UseQueryResult<Event[]>,
  feature: 'door' | 'boxOffice',
) {
  const t = useTranslations(feature);
  const pull = usePull(query.refetch);

  return {
    events: query.data,
    failed: query.isError,
    isRefreshing: pull.isRefreshing,
    onRefresh: pull.onRefresh,
    onRetry: () => {
      void query.refetch();
    },
    words: {
      heading: t('heading'),
      failed: t('failed'),
      retry: t('retry'),
      empty: t('empty'),
      emptyBody: t('emptyBody'),
    },
  };
}

/**
 * The events an account can work at, to choose one: the door's (decision 1005) and the box
 * office's (M4). One card of rows, each led by its day as a calendar leaf, today's in the accent,
 * with the time and what the feature says of it under its name (decision 1015).
 */
export function EventListScreen<Event extends Listed>(props: EventListScreenProps<Event>) {
  const { words, isRefreshing, onRefresh } = props;
  const accent = useThemeColor('accent');

  return (
    <Screen edges={BELOW_HEADER}>
      <ScrollView
        contentContainerClassName="px-5 pb-12 pt-4"
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            colors={[accent]}
            onRefresh={onRefresh}
            refreshing={isRefreshing}
            tintColor={accent}
          />
        }
      >
        <Reveal className="gap-4">
          <Text accessibilityRole="header" className="text-[15px] text-muted">
            {words.heading}
          </Text>
          <EventRows {...props} />
        </Reveal>
      </ScrollView>
    </Screen>
  );
}

function EventRows<Event extends Listed>({
  events,
  failed,
  words,
  describe,
  emptyIcon,
  onRetry,
  onOpen,
}: EventListScreenProps<Event>) {
  const language = useLocale();

  if (events === undefined) {
    return failed ? (
      <ErrorState isFramed onRetry={onRetry} retry={words.retry} title={words.failed} />
    ) : (
      <RowsSkeleton rows={3} />
    );
  }

  if (events.length === 0) {
    return (
      <EmptyState description={words.emptyBody} icon={emptyIcon} isFramed title={words.empty} />
    );
  }

  return (
    <ListCard inset="leading">
      {events.map((event) => {
        const zone = { timeZone: event.timezone, language };
        const leaf = dateLeafIn(event.startsAt, zone);
        // Today where the event is, which is the day its door and box office work.
        const today = dateLeafIn(new Date(), zone);
        const isToday = leaf.day === today.day && leaf.month === today.month;

        return (
          <ListRow
            key={event.id}
            leading={<DateTile day={leaf.day} isHighlighted={isToday} month={leaf.month} />}
            onPress={() => {
              onOpen(event);
            }}
            subtitle={[`${leaf.weekday} ${formatTimeIn(event.startsAt, zone)}`, describe(event)]
              .filter((part) => part !== '')
              .join(' · ')}
            subtitleLines={2}
            title={event.name}
            titleLines={2}
          />
        );
      })}
    </ListCard>
  );
}
