import type { DoorSnapshot } from '@mela/door-core';
import { formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { EmptyState } from '@mela/native/ui/empty-state';
import { Icon } from '@mela/native/ui/icon';
import { Notice } from '@mela/native/ui/notice';
import { Card, cn } from 'heroui-native';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

/** How the door stands, as its pill colours it: live, without signal, or still getting the list. */
type Standing = 'live' | 'offline' | 'loading';

const PILLS = {
  live: { pill: 'bg-success-soft', text: 'text-success-soft-foreground', dot: 'bg-success' },
  offline: { pill: 'bg-warning-soft', text: 'text-warning-soft-foreground', dot: 'bg-warning' },
  loading: { pill: 'bg-default', text: 'text-default-foreground', dot: 'bg-muted' },
} as const satisfies Record<Standing, { pill: string; text: string; dot: string }>;

type StatusLine = { standing: Standing; text: string };

/** The pill's words: live with when it last heard from Mela, or checking on the phone and why. */
function useStatusLine({ status, isOnline, lastSyncAt, state }: DoorSnapshot, timeZone: string) {
  const t = useTranslations('door');
  const language = useLocale();
  const queued = state?.queue.length ?? 0;

  if (status === 'removed' || status === 'unavailable') {
    return null;
  }

  if (status === 'loading') {
    return { standing: 'loading', text: t('connecting') } satisfies StatusLine;
  }

  if (!isOnline) {
    const text = queued > 0 ? t('offlineQueued', { count: queued }) : t('offline');

    return { standing: 'offline', text } satisfies StatusLine;
  }

  const updated =
    lastSyncAt === null
      ? ''
      : ` · ${t('updatedAt', { time: formatTimeIn(lastSyncAt, { timeZone, language }) })}`;

  return { standing: 'live', text: `${t('live')}${updated}` } satisfies StatusLine;
}

export type DoorStatusProps = {
  door: DoorSnapshot;
  timeZone: string;
  onDismissConflicts: () => void;
};

/**
 * Where the door stands, small at the top (doc 04's scanner: a clear offline indicator and the
 * last sync): a pill, green while live with when it last heard from Mela, amber with no signal
 * and what it has to send. Under it, tickets two doors let in, until they're seen.
 */
export function DoorStatus({ door, timeZone, onDismissConflicts }: DoorStatusProps) {
  const t = useTranslations('door');
  const line = useStatusLine(door, timeZone);
  const conflicts = door.state?.conflicts.length ?? 0;

  return (
    <>
      {line && (
        <View
          accessibilityLiveRegion="polite"
          className={cn(
            'min-h-8 shrink flex-row items-center gap-2 self-start rounded-full px-3 py-1.5',
            PILLS[line.standing].pill,
          )}
        >
          {line.standing === 'offline' ? (
            <Icon name="offline" size={14} tone="warning-soft-foreground" weight="semibold" />
          ) : (
            <View className={cn('size-2 rounded-full', PILLS[line.standing].dot)} />
          )}
          <Text className={cn('shrink text-sm font-semibold', PILLS[line.standing].text)}>
            {line.text}
          </Text>
        </View>
      )}
      {conflicts > 0 && (
        <Notice
          description={t('conflicts.body')}
          dismiss={{ label: t('conflicts.dismiss'), onPress: onDismissConflicts }}
          icon="alert"
          title={t('conflicts.title', { count: conflicts })}
          tone="warning"
        />
      )}
    </>
  );
}

type DoorClosedProps = { door: DoorSnapshot; eventName: string };

/**
 * In the camera's place when this phone can't scan the event: it has never had the list and
 * needs signal once to fetch it, or the account was taken off the event and its tickets went.
 */
export function DoorClosed({ door, eventName }: DoorClosedProps) {
  const t = useTranslations('door');
  const isRemoved = door.status === 'removed';

  return (
    <Card className="flex-1 justify-center p-0">
      <View accessibilityLiveRegion="polite">
        <EmptyState
          icon={isRemoved ? 'alert' : 'offline'}
          title={
            isRemoved ? t('removed', { event: eventName }) : t('needsSignal', { event: eventName })
          }
          tone={isRemoved ? 'danger' : 'warning'}
        />
      </View>
    </Card>
  );
}
