import { arrivals, type DoorSnapshot } from '@mela/door-core';
import { formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Button, Card } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

export type DoorStatusProps = {
  door: DoorSnapshot;
  eventName: string;
  timeZone: string;
  onDismissConflicts: () => void;
};

/**
 * Where the door stands, in a line: live with when it last heard from Mela, or checking on the
 * phone with what it has to send; who is in so far; and tickets two doors let in (doc 23).
 */
export function DoorStatus({ door, eventName, timeZone, onDismissConflicts }: DoorStatusProps) {
  const t = useTranslations('door');
  const language = useLocale();
  const { state, status, isOnline, lastSyncAt } = door;
  const queued = state?.queue.length ?? 0;
  const line = (() => {
    if (status === 'removed') {
      return t('removed', { event: eventName });
    }

    if (status === 'unavailable') {
      return t('needsSignal', { event: eventName });
    }

    if (status === 'loading') {
      return t('connecting');
    }

    if (!isOnline) {
      return queued > 0 ? t('offlineQueued', { count: queued }) : t('offline');
    }

    return lastSyncAt === null
      ? t('live')
      : `${t('live')} · ${t('updatedAt', { time: formatTimeIn(lastSyncAt, { timeZone, language }) })}`;
  })();
  const conflicts = state?.conflicts.length ?? 0;

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap items-baseline justify-between gap-2">
        <Text
          accessibilityLiveRegion="polite"
          className={`flex-1 text-sm ${isOnline ? 'text-muted' : 'text-warning'}`}
        >
          {line}
        </Text>
        {state && (
          <Text className="text-sm font-medium text-foreground tabular-nums">
            {t('arrivals', arrivals(state))}
          </Text>
        )}
      </View>
      {conflicts > 0 && (
        <Card>
          <Card.Body className="gap-2">
            <Card.Title>{t('conflicts.title', { count: conflicts })}</Card.Title>
            <Card.Description>{t('conflicts.body')}</Card.Description>
            <Button
              className="self-start"
              onPress={onDismissConflicts}
              size="sm"
              variant="secondary"
            >
              {t('conflicts.dismiss')}
            </Button>
          </Card.Body>
        </Card>
      )}
    </View>
  );
}
