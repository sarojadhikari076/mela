import { openingDay, saaitDayFor, type Calendar } from '@mela/contracts';
import {
  adMonthSpan,
  bikramSambatMonthDays,
  bikramSambatOfDate,
  bsMonthTitle,
  dateInNepal,
  stepMonth,
} from '@mela/i18n';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useLocale } from 'use-intl';

import { calendarQuery, type Month } from './calendar-query';
import type { CalendarChoice, CalendarScreenProps } from './calendar-screen';

/** The month a day falls in; a day past the converter's table opens Baisakh 2083. */
function monthOf(date: string): Month {
  const day = bikramSambatOfDate(date);

  return { year: day?.year ?? 2083, month: day?.month ?? 1 };
}

/**
 * The day shown under the month: the one chosen if the month has it, else today, the next saait
 * day or the first; with saait days only, a saait day (decision 910).
 */
function dayIn(calendar: Calendar, choice: CalendarChoice): string {
  const day = openingDay(calendar, choice.selected);

  return choice.saaitOnly ? saaitDayFor(calendar, day) : day;
}

type MonthCalendar = Omit<CalendarScreenProps, 'header' | 'canWrite' | 'onOpenSlot' | 'notices'> & {
  month: Month;
  /** When the month on screen was read, for the offline notice. */
  updatedAt: number;
  /** "Mangsir 2083", and the AD months it spans, "Nov–Dec 2026". */
  title: string;
  span: string | undefined;
};

/**
 * A venue's calendar as a person moves about it (decision 996): the month, read a month at a time
 * with the months either side read ahead, and what they've chosen to see. The Calendar tab and
 * a booking's "Hold a date" draw the same month from it.
 */
export function useMonthCalendar(
  organizationId: string,
  initial?: Partial<CalendarChoice>,
): MonthCalendar {
  const language = useLocale();
  const queryClient = useQueryClient();
  const [today] = useState(() => dateInNepal(new Date()));
  const [month, setMonth] = useState(() => monthOf(today));
  const [choice, setChoice] = useState<CalendarChoice>({
    selected: today,
    hall: null,
    view: 'month',
    saaitOnly: false,
    ...initial,
  });
  const calendar = useQuery(calendarQuery(organizationId, month));
  const [isPulling, setIsPulling] = useState(false);
  const shown = calendar.data && { ...choice, selected: dayIn(calendar.data, choice) };
  const days = bikramSambatMonthDays(month.year, month.month);
  const first = days[0];
  const last = days.at(-1);

  useEffect(() => {
    for (const by of [-1, 1] as const) {
      queryClient
        .query(calendarQuery(organizationId, stepMonth(month.year, month.month, by)))
        .catch(() => undefined);
    }
  }, [queryClient, organizationId, month]);

  return {
    month,
    title: bsMonthTitle(month.year, month.month, language),
    span: first && last ? adMonthSpan(first, last, language) : undefined,
    calendar: calendar.data,
    choice: shown ?? choice,
    failed: calendar.isError,
    isRefreshing: isPulling,
    updatedAt: calendar.dataUpdatedAt,
    onChoose: (next) => {
      // What was shown stays chosen, so turning saait days off keeps the day it moved to.
      setChoice((before) => ({ ...before, ...(shown && { selected: shown.selected }), ...next }));
    },
    onRefresh: () => {
      setIsPulling(true);
      void calendar.refetch().finally(() => {
        setIsPulling(false);
      });
    },
    onRetry: () => {
      void calendar.refetch();
    },
    onStep: (by) => {
      setMonth(stepMonth(month.year, month.month, by));
    },
    onToday: () => {
      setMonth(monthOf(today));
      setChoice((before) => ({ ...before, selected: today }));
    },
  };
}
