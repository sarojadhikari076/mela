import type { DoorSnapshot } from '@mela/door-core';
import { formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Card, Separator } from 'heroui-native';
import { Fragment } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

export type DoorStatsProps = { door: DoorSnapshot; timeZone: string };

/**
 * Every door's count, as the server last told it, gate by gate, and whether this phone has sent
 * everything it let in (doc 23's stats; decision 1006).
 */
export function DoorStats({ door, timeZone }: DoorStatsProps) {
  const t = useTranslations('door.stats');
  const language = useLocale();
  const { serverStats, lastSyncAt, state } = door;
  const queued = state?.queue.length ?? 0;

  if (!serverStats) {
    return null;
  }

  return (
    <Card>
      <Card.Body className="gap-3">
        <Card.Title>{t('title')}</Card.Title>
        <Text className="text-2xl font-semibold text-foreground tabular-nums">
          {t('inCount', { admitted: serverStats.arrived, total: serverStats.total })}
        </Text>
        {lastSyncAt !== null && (
          <Card.Description>
            {t('everyDoor', { time: formatTimeIn(lastSyncAt, { timeZone, language }) })}
          </Card.Description>
        )}
        {serverStats.byGate.length > 1 && (
          <View className="gap-2">
            <Text className="text-sm font-semibold text-foreground">{t('byGate')}</Text>
            {serverStats.byGate.map((gate, index) => (
              <Fragment key={gate.gateId ?? gate.name}>
                {index > 0 && <Separator />}
                <View className="flex-row justify-between gap-3">
                  <Text className="flex-1 text-sm text-foreground">{gate.name}</Text>
                  <Text className="text-sm text-foreground tabular-nums">
                    {String(gate.admitted)}
                  </Text>
                </View>
              </Fragment>
            ))}
          </View>
        )}
        <Text className="text-sm text-muted">
          {queued > 0 ? t('waiting', { count: queued }) : t('allSent')}
        </Text>
      </Card.Body>
    </Card>
  );
}
