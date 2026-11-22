import { arrivals, type DoorSnapshot } from '@mela/door-core';
import { formatTimeIn } from '@mela/i18n';
import { Text } from '@mela/native/text';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Notice } from '@mela/native/ui/notice';
import { ProgressBar } from '@mela/native/ui/progress-bar';
import { ListCard, ListRow } from '@mela/native/ui/row';
import { Section } from '@mela/native/ui/section';
import { StatCard } from '@mela/native/ui/stat';
import { cn, PressableFeedback } from 'heroui-native';
import { ScrollView } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

export type DoorStatsProps = { door: DoorSnapshot; timeZone: string };

/** Who is in: every door's, as the server last said and when; until then, this phone's own. */
function useDoorCount({ serverStats, lastSyncAt, state }: DoorSnapshot, timeZone: string) {
  const t = useTranslations('door.stats');
  const language = useLocale();

  if (!serverStats) {
    return { count: state ? arrivals(state) : { admitted: 0, total: 0 }, asOf: undefined };
  }

  return {
    count: { admitted: serverStats.arrived, total: serverStats.total },
    asOf:
      lastSyncAt === null
        ? undefined
        : t('everyDoor', { time: formatTimeIn(lastSyncAt, { timeZone, language }) }),
  };
}

/**
 * Every door's count, as the server last told it, gate by gate, and whether this phone has sent
 * everything it let in (doc 23's stats; decision 1006), in the reader's place while it's open.
 * Before the server has told it, the count this phone holds.
 */
export function DoorStats({ door, timeZone }: DoorStatsProps) {
  const t = useTranslations('door.stats');
  const { serverStats, state } = door;
  const queued = state?.queue.length ?? 0;
  const { count, asOf } = useDoorCount(door, timeZone);
  const inCount = t('inCount', count);

  return (
    <ScrollView contentContainerClassName="gap-7 pb-4" showsVerticalScrollIndicator={false}>
      <StatCard
        accessibilityLabel={`${t('title')}: ${inCount}`}
        footnote={asOf}
        icon="guests"
        isHero
        label={t('title')}
        value={inCount}
      >
        <ProgressBar
          accessibilityLabel={inCount}
          tone="success"
          value={count.total === 0 ? 0 : count.admitted / count.total}
        />
      </StatCard>
      {serverStats && serverStats.byGate.length > 1 && (
        <Section title={t('byGate')}>
          <ListCard inset="leading" look="inset">
            {serverStats.byGate.map((gate) => (
              <ListRow
                key={gate.gateId ?? gate.name}
                leading={<IconTile name="gate" />}
                title={gate.name}
                value={String(gate.admitted)}
              />
            ))}
          </ListCard>
        </Section>
      )}
      <Notice
        icon={queued > 0 ? 'clock' : 'checkCircle'}
        isQuiet
        title={queued > 0 ? t('waiting', { count: queued }) : t('allSent')}
        tone={queued > 0 ? 'warning' : 'success'}
      />
    </ScrollView>
  );
}

type StatsToggleProps = { door: DoorSnapshot; isOpen: boolean; onToggle: () => void };

/**
 * Who is in so far, at the end of the door's bar: the count at a glance, and the way to every
 * door's, gate by gate, which takes the camera's place until it's pressed again.
 */
export function StatsToggle({ door, isOpen, onToggle }: StatsToggleProps) {
  const t = useTranslations('door');
  const count = door.state ? t('arrivals', arrivals(door.state)) : null;

  return (
    <PressableFeedback
      accessibilityLabel={t('stats.title')}
      accessibilityRole="button"
      accessibilityState={{ selected: isOpen }}
      accessibilityValue={count === null ? undefined : { text: count }}
      animation={{ scale: { value: 0.96 } }}
      className={cn(
        'h-12 min-w-12 flex-row items-center justify-center gap-2 rounded-2xl px-3.5',
        isOpen ? 'bg-foreground' : 'bg-default',
      )}
      onPress={onToggle}
      style={{ borderCurve: 'continuous' }}
    >
      <Icon name="chart" size={18} tone={isOpen ? 'background' : 'default-foreground'} />
      {count !== null && (
        <Text
          className={cn(
            'text-base font-semibold tabular-nums',
            isOpen ? 'text-background' : 'text-default-foreground',
          )}
          numberOfLines={1}
        >
          {count}
        </Text>
      )}
    </PressableFeedback>
  );
}
