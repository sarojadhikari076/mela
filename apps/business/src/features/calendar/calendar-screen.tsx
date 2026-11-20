import { hallsShown, type Calendar, type CalendarSlot } from '@mela/contracts';
import { Text } from '@mela/native/text';
import { Button, Spinner, Switch, Tabs, TagGroup } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Chevron } from '../../shared/chevron';
import { TabScroll } from '../../shared/tab-scroll';

import { DayHalls } from './day-halls';
import { HallTimeline } from './hall-timeline';
import { MonthGrid } from './month-grid';

export type CalendarView = 'month' | 'halls';

/** What the person has chosen to see; the month itself is the route's. */
export type CalendarChoice = {
  /** The AD day chosen, `YYYY-MM-DD`. */
  selected: string;
  /** A hall's id, or null for every hall. */
  hall: string | null;
  view: CalendarView;
  saaitOnly: boolean;
};

const ALL_HALLS = 'all';

export type CalendarScreenProps = {
  header: ReactNode;
  /** Undefined while the month is read; `failed` then says it couldn't be. */
  calendar: Calendar | undefined;
  failed: boolean;
  choice: CalendarChoice;
  canWrite: boolean;
  /** Whether Month and Halls are offered; a picker shows the month alone. */
  hasViews?: boolean;
  notices?: ReactNode;
  isRefreshing: boolean;
  onRefresh: () => void;
  onRetry: () => void;
  onStep: (by: -1 | 1) => void;
  onToday: () => void;
  onChoose: (next: Partial<CalendarChoice>) => void;
  onOpenSlot: (date: string, slot: CalendarSlot) => void;
};

/**
 * A venue's calendar (doc 22, decisions 820 and 996): the Bikram Sambat month with the chosen
 * day's halls under it, or every hall against every day. Saait days only, and one hall or all, as
 * on the dashboard. A free shift is held from here, a taken one waitlisted.
 */
export function CalendarScreen({
  header,
  calendar,
  failed,
  choice,
  canWrite,
  hasViews = true,
  notices,
  isRefreshing,
  onRefresh,
  onRetry,
  onStep,
  onToday,
  onChoose,
  onOpenSlot,
}: CalendarScreenProps) {
  return (
    <TabScroll refreshControl={<RefreshControl onRefresh={onRefresh} refreshing={isRefreshing} />}>
      {header}
      <Toolbar
        calendar={calendar}
        choice={choice}
        hasViews={hasViews}
        onChoose={onChoose}
        onStep={onStep}
        onToday={onToday}
      />
      {notices}
      {calendar ? (
        <Month
          calendar={calendar}
          canWrite={canWrite}
          choice={choice}
          onChoose={onChoose}
          onOpenSlot={onOpenSlot}
        />
      ) : (
        <Loading failed={failed} onRetry={onRetry} />
      )}
    </TabScroll>
  );
}

type ToolbarProps = Pick<
  CalendarScreenProps,
  'calendar' | 'choice' | 'onChoose' | 'onStep' | 'onToday'
> & { hasViews: boolean };

/** The way about the months, then what to show: the view, saait days only, one hall or all. */
function Toolbar({ calendar, choice, hasViews, onChoose, onStep, onToday }: ToolbarProps) {
  const t = useTranslations('calendar');
  const halls = calendar?.halls ?? [];

  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-2">
        <Button
          accessibilityLabel={t('previous')}
          isIconOnly
          onPress={() => {
            onStep(-1);
          }}
          size="sm"
          variant="secondary"
        >
          <Chevron direction="left" size={16} />
        </Button>
        <Button
          accessibilityLabel={t('next')}
          isIconOnly
          onPress={() => {
            onStep(1);
          }}
          size="sm"
          variant="secondary"
        >
          <Chevron direction="right" size={16} />
        </Button>
        <Button onPress={onToday} size="sm" variant="secondary">
          {t('today')}
        </Button>
        <View className="flex-1 flex-row items-center justify-end gap-2">
          <Text className="shrink text-sm text-foreground" numberOfLines={1}>
            {t('saaitOnly')}
          </Text>
          <Switch
            accessibilityLabel={t('saaitOnly')}
            isSelected={choice.saaitOnly}
            onSelectedChange={(saaitOnly) => {
              onChoose({ saaitOnly });
            }}
          />
        </View>
      </View>
      {hasViews && (
        <Tabs
          onValueChange={(view) => {
            onChoose({ view: view === 'halls' ? 'halls' : 'month' });
          }}
          value={choice.view}
        >
          <Tabs.List>
            <Tabs.Indicator />
            <Tabs.Trigger value="month">
              <Tabs.Label>{t('viewMonth')}</Tabs.Label>
            </Tabs.Trigger>
            <Tabs.Trigger value="halls">
              <Tabs.Label>{t('viewHalls')}</Tabs.Label>
            </Tabs.Trigger>
          </Tabs.List>
        </Tabs>
      )}
      {halls.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TagGroup
            onSelectionChange={(keys) => {
              const [hall] = [...keys];

              onChoose({ hall: hall === undefined || hall === ALL_HALLS ? null : String(hall) });
            }}
            selectedKeys={[choice.hall ?? ALL_HALLS]}
            selectionMode="single"
            size="sm"
          >
            <TagGroup.List className="flex-nowrap">
              {[{ id: ALL_HALLS, name: t('allHalls') }, ...halls].map(({ id, name }) => (
                <TagGroup.Item key={id} id={id}>
                  {name}
                </TagGroup.Item>
              ))}
            </TagGroup.List>
          </TagGroup>
        </ScrollView>
      )}
    </View>
  );
}

type MonthProps = Pick<CalendarScreenProps, 'choice' | 'canWrite' | 'onChoose' | 'onOpenSlot'> & {
  calendar: Calendar;
};

/** The month as chosen: the grid and the day's halls, or the halls' timeline. */
function Month({ calendar, choice, canWrite, onChoose, onOpenSlot }: MonthProps) {
  const t = useTranslations('calendar');
  const halls = hallsShown(calendar, choice.hall);
  const day = calendar.days.find(({ date }) => date === choice.selected);
  const hasSaait = calendar.days.some(({ saait }) => saait.length > 0);

  if (calendar.halls.length === 0 || calendar.shifts.length === 0) {
    return (
      <View className="gap-1">
        <Text className="text-base font-semibold text-foreground">{t('noHalls')}</Text>
        <Text className="text-sm text-muted">{t('noHallsHint')}</Text>
      </View>
    );
  }

  return (
    <>
      {!calendar.saaitKnown && (
        <Text className="text-sm text-muted">{t('saaitUnknown', { year: calendar.year })}</Text>
      )}
      {calendar.saaitKnown && choice.saaitOnly && !hasSaait && (
        <Text className="text-sm text-muted">{t('noSaait')}</Text>
      )}
      {choice.view === 'halls' ? (
        <HallTimeline
          calendar={calendar}
          focusDay={choice.selected}
          halls={halls}
          onOpenSlot={onOpenSlot}
          saaitOnly={choice.saaitOnly}
        />
      ) : (
        <>
          <MonthGrid
            calendar={calendar}
            onSelect={(selected) => {
              onChoose({ selected });
            }}
            saaitOnly={choice.saaitOnly}
            selected={choice.selected}
          />
          {day && (
            <DayHalls
              calendar={calendar}
              canWrite={canWrite}
              day={day}
              halls={halls}
              onOpenSlot={(slot) => {
                onOpenSlot(day.date, slot);
              }}
            />
          )}
        </>
      )}
    </>
  );
}

type LoadingProps = { failed: boolean; onRetry: () => void };

function Loading({ failed, onRetry }: LoadingProps) {
  const t = useTranslations('calendar');

  return failed ? (
    <View className="items-start gap-3">
      <Text className="text-base text-foreground">{t('failed')}</Text>
      <Button onPress={onRetry} variant="secondary">
        {t('retry')}
      </Button>
    </View>
  ) : (
    <View className="items-center py-16">
      <Spinner />
    </View>
  );
}
