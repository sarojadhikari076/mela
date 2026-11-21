import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import type { UseQueryResult } from '@tanstack/react-query';
import { Button, Card, Spinner, useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { usePull } from './use-pull';

/** What a list of events says, in its own feature's words. */
export type EventListWords = {
  heading: string;
  failed: string;
  retry: string;
  empty: string;
  emptyBody: string;
};

type Listed = { id: string; name: string };

export type EventListScreenProps<Event extends Listed> = {
  /** Undefined until the API has answered. */
  events: Event[] | undefined;
  failed: boolean;
  isRefreshing: boolean;
  words: EventListWords;
  /** What a card says under the event's name: where and when, or what is left to sell. */
  describe: (event: Event) => ReactNode;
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
 * office's (M4), pulled down to read again.
 */
export function EventListScreen<Event extends Listed>(props: EventListScreenProps<Event>) {
  const { words, isRefreshing, onRefresh } = props;
  const accent = useThemeColor('accent');

  return (
    <Screen edges={BELOW_HEADER}>
      <ScrollView
        contentContainerClassName="gap-4 p-6"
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
        <Text accessibilityRole="header" className="text-2xl font-semibold text-foreground">
          {words.heading}
        </Text>
        <EventCards {...props} />
      </ScrollView>
    </Screen>
  );
}

function EventCards<Event extends Listed>({
  events,
  failed,
  words,
  describe,
  onRetry,
  onOpen,
}: EventListScreenProps<Event>) {
  if (events === undefined) {
    return failed ? (
      <View className="gap-3">
        <Text className="text-base text-foreground">{words.failed}</Text>
        <Button className="self-start" onPress={onRetry} variant="secondary">
          {words.retry}
        </Button>
      </View>
    ) : (
      <Spinner />
    );
  }

  if (events.length === 0) {
    return (
      <View className="gap-1">
        <Text className="text-base font-medium text-foreground">{words.empty}</Text>
        <Text className="text-sm text-muted">{words.emptyBody}</Text>
      </View>
    );
  }

  return events.map((event) => (
    <Pressable
      accessibilityRole="button"
      key={event.id}
      onPress={() => {
        onOpen(event);
      }}
    >
      <Card>
        <Card.Body className="gap-1">
          <Card.Title>{event.name}</Card.Title>
          {describe(event)}
        </Card.Body>
      </Card>
    </Pressable>
  ));
}
