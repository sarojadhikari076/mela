import type { DoorEvent } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';
import { BELOW_HEADER, Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, Card, Spinner, useThemeColor } from 'heroui-native';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

export type DoorEventsScreenProps = {
  /** Undefined until the API has answered. */
  events: DoorEvent[] | undefined;
  failed: boolean;
  isRefreshing: boolean;
  onRefresh: () => void;
  onRetry: () => void;
  onOpen: (event: DoorEvent) => void;
};

/** What this account may scan today, events and functions alike (decision 1005). */
export function DoorEventsScreen(props: DoorEventsScreenProps) {
  const { events, failed, isRefreshing, onRefresh } = props;
  const t = useTranslations('door');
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
          {t('heading')}
        </Text>
        <DoorEventList {...props} events={events} failed={failed} />
      </ScrollView>
    </Screen>
  );
}

function DoorEventList({ events, failed, onRetry, onOpen }: DoorEventsScreenProps) {
  const t = useTranslations('door');
  const language = useLocale();

  if (events === undefined) {
    return failed ? (
      <View className="gap-3">
        <Text className="text-base text-foreground">{t('failed')}</Text>
        <Button className="self-start" onPress={onRetry} variant="secondary">
          {t('retry')}
        </Button>
      </View>
    ) : (
      <Spinner />
    );
  }

  if (events.length === 0) {
    return (
      <View className="gap-1">
        <Text className="text-base font-medium text-foreground">{t('empty')}</Text>
        <Text className="text-sm text-muted">{t('emptyBody')}</Text>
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
          <Card.Description>
            {[event.venueName, event.city].filter((part) => part !== '').join(' · ')}
          </Card.Description>
          <Text className="text-sm text-muted">
            {formatDateTimeIn(event.startsAt, { timeZone: event.timezone, language })}
          </Text>
        </Card.Body>
      </Card>
    </Pressable>
  ));
}
