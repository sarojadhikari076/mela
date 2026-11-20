import { bikramSambatOfDate, isBikramSambatMonthKnown, type BikramSambatDay } from '@mela/i18n';
import type { Route } from 'next';

/**
 * The venue calendar's page state, read from and written to its address (decision 820). Pure, and
 * no `'use client'`, because the page reads its address with it on the server and the views draw
 * with it in the browser. The sums the views draw are `@mela/contracts`' (decision 996).
 */

export const CALENDAR_VIEWS = ['month', 'halls'] as const;

export type CalendarView = (typeof CALENDAR_VIEWS)[number];

/** What the address holds: the month, the day chosen, one hall or all, the view, saait only. */
export type CalendarState = {
  year: number;
  month: number;
  /** An AD day, `YYYY-MM-DD`, or null for none chosen in the address. */
  day: string | null;
  /** A hall's id, or null for every hall. */
  hall: string | null;
  view: CalendarView;
  saaitOnly: boolean;
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const isMonth = (year: number, month: number) =>
  Number.isInteger(year) && Number.isInteger(month) && isBikramSambatMonthKnown(year, month);

type Month = { year: number; month: number };

/** The month asked for, else the month of the day asked for, else this month in Nepal. */
function monthOf(asked: Month, ofDay: BikramSambatDay | null, today: string): Month {
  if (isMonth(asked.year, asked.month)) {
    return asked;
  }

  if (ofDay && isMonth(ofDay.year, ofDay.month)) {
    return ofDay;
  }

  const now = bikramSambatOfDate(today);

  return { year: now?.year ?? 2083, month: now?.month ?? 1 };
}

/**
 * The calendar's state from its address. A day alone names its own month, so a link to
 * `?day=2026-11-26` opens Mangsir; anything unreadable falls back to this month in Nepal.
 */
export function readCalendarState(
  params: Record<string, string | undefined>,
  today: string,
): CalendarState {
  const day = ISO_DAY.test(params.day ?? '') ? (params.day ?? null) : null;
  const ofDay = day ? bikramSambatOfDate(day) : null;
  const { year, month } = monthOf(
    { year: Number(params.year), month: Number(params.month) },
    ofDay,
    today,
  );
  const hall = params.hall ?? '';

  return {
    year,
    month,
    day: ofDay?.year === year && ofDay.month === month ? day : null,
    hall: hall.length > 0 && hall.length <= 64 ? hall : null,
    view: params.view === 'halls' ? 'halls' : 'month',
    saaitOnly: params.saait === '1',
  };
}

/** The address for a state, leaving out what is the default so a plain link stays plain. */
export function calendarHref(state: Partial<CalendarState>): Route {
  const params = new URLSearchParams();

  if (state.year !== undefined && state.month !== undefined) {
    params.set('year', String(state.year));
    params.set('month', String(state.month));
  }

  if (state.day) {
    params.set('day', state.day);
  }

  if (state.hall) {
    params.set('hall', state.hall);
  }

  if (state.view === 'halls') {
    params.set('view', 'halls');
  }

  if (state.saaitOnly) {
    params.set('saait', '1');
  }

  const query = params.toString();

  return query ? `/venue/calendar?${query}` : '/venue/calendar';
}
