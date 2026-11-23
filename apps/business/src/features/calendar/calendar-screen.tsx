import { hallsShown, type Calendar, type CalendarSlot } from '@mela/contracts';
import { EmptyState, ErrorState } from '@mela/native/ui/empty-state';
import { Notice } from '@mela/native/ui/notice';
import { RowsSkeleton } from '@mela/native/ui/skeletons';
import { TabScroll } from '@mela/native/ui/tab-scroll';
import { Card, SkeletonGroup, useThemeColor } from 'heroui-native';
import type { ReactNode } from 'react';
import { RefreshControl, View } from 'react-native';
import { useTranslations } from 'use-intl';

import type { CalendarChoice } from './calendar-choice';
import { CalendarToolbar } from './calendar-toolbar';
import { DayHalls } from './day-halls';
import { HallTimeline } from './hall-timeline';
import { MonthGrid } from './month-grid';

export type { CalendarChoice } from './calendar-choice';

export type CalendarScreenProps = {
  /** The tab's header; a page sheet has its own bar instead. */
  header?: ReactNode;
  /** "Mangsir 2083", the month shown, and the AD months it spans under it. */
  monthTitle: string;
  monthSpan?: string;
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
  /** The booking whose date is being held or moved, whose own slots it can't take or wait on. */
  ownBookingId?: string;
};

/**
 * A venue's calendar (doc 22, decisions 820, 996 and 1015): the Bikram Sambat month with the
 * chosen day's halls under it, or every hall against every day. Saait days only, and one hall or
 * all, as on the dashboard. A free shift is held from here, a taken one waitlisted. Before the
 * month arrives, its grid's shape.
 */
export function CalendarScreen({
  header,
  monthTitle,
  monthSpan,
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
  ownBookingId,
}: CalendarScreenProps) {
  const accent = useThemeColor('accent');

  return (
    <TabScroll
      refreshControl={
        <RefreshControl
          colors={[accent]}
          onRefresh={onRefresh}
          refreshing={isRefreshing}
          tintColor={accent}
        />
      }
    >
      {header}
      {notices}
      <CalendarToolbar
        calendar={calendar}
        choice={choice}
        hasViews={hasViews}
        monthSpan={monthSpan}
        monthTitle={monthTitle}
        onChoose={onChoose}
        onStep={onStep}
        onToday={onToday}
      />
      {calendar ? (
        <Month
          calendar={calendar}
          canWrite={canWrite}
          choice={choice}
          onChoose={onChoose}
          onOpenSlot={onOpenSlot}
          ownBookingId={ownBookingId}
        />
      ) : (
        <Loading failed={failed} onRetry={onRetry} />
      )}
    </TabScroll>
  );
}

type MonthProps = Pick<
  CalendarScreenProps,
  'choice' | 'canWrite' | 'onChoose' | 'onOpenSlot' | 'ownBookingId'
> & {
  calendar: Calendar;
};

/** The month as chosen: the grid and the day's halls, or the halls' timeline. */
function Month({ calendar, choice, canWrite, onChoose, onOpenSlot, ownBookingId }: MonthProps) {
  const t = useTranslations('calendar');
  const halls = hallsShown(calendar, choice.hall);
  const day = calendar.days.find(({ date }) => date === choice.selected);
  const hasSaait = calendar.days.some(({ saait }) => saait.length > 0);

  if (calendar.halls.length === 0 || calendar.shifts.length === 0) {
    return <EmptyState description={t('noHallsHint')} icon="hall" title={t('noHalls')} />;
  }

  return (
    <>
      {!calendar.saaitKnown && (
        <Notice icon="info" isQuiet title={t('saaitUnknown', { year: calendar.year })} />
      )}
      {calendar.saaitKnown && choice.saaitOnly && !hasSaait && (
        <Notice icon="sparkles" isQuiet title={t('noSaait')} />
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
              ownBookingId={ownBookingId}
            />
          )}
        </>
      )}
    </>
  );
}

type LoadingProps = { failed: boolean; onRetry: () => void };

/** Until the month arrives, its grid and a day's shifts in outline; or why it couldn't. */
function Loading({ failed, onRetry }: LoadingProps) {
  const t = useTranslations('calendar');

  if (failed) {
    return <ErrorState onRetry={onRetry} retry={t('retry')} title={t('failed')} />;
  }

  return (
    <>
      <MonthSkeleton />
      <RowsSkeleton rows={3} />
    </>
  );
}

const WEEK = [0, 1, 2, 3, 4, 5, 6] as const;
const WEEKS = [0, 1, 2, 3, 4] as const;

/** A month's grid before it arrives: the weekday row and five weeks of day circles. */
function MonthSkeleton() {
  return (
    <Card
      accessibilityElementsHidden
      className="p-4"
      importantForAccessibility="no-hide-descendants"
    >
      <SkeletonGroup className="gap-3" isLoading>
        <View className="flex-row">
          {WEEK.map((column) => (
            <View className="flex-1 items-center" key={column}>
              <SkeletonGroup.Item className="h-3 w-6 rounded-full" />
            </View>
          ))}
        </View>
        {WEEKS.map((row) => (
          <View className="flex-row" key={row}>
            {WEEK.map((column) => (
              <View className="flex-1 items-center py-2" key={column}>
                <SkeletonGroup.Item className="size-9 rounded-full" />
              </View>
            ))}
          </View>
        ))}
      </SkeletonGroup>
    </Card>
  );
}
