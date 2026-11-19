import { addDays, bikramSambatMonthDays, bikramSambatOfDate } from '@mela/i18n';

import { weekdayOf } from './venue-calendar';

/** The functions a venue plans from: this week, the next, or this BS month (decision 826). */
export const FUNCTION_RANGES = ['week', 'next', 'month'] as const;

export type FunctionRange = (typeof FUNCTION_RANGES)[number];

export const readFunctionRange = (value: string | undefined): FunctionRange =>
  value === 'next' || value === 'month' ? value : 'week';

const WEEK = 7;

/** The days a range covers: whole weeks from Sunday, Nepal's first day, or the whole BS month. */
export function functionDays(range: FunctionRange, today: string): { from: string; to: string } {
  const sunday = addDays(today, -weekdayOf(today));

  if (range === 'next') {
    return { from: addDays(sunday, WEEK), to: addDays(sunday, 2 * WEEK - 1) };
  }

  if (range === 'month') {
    const day = bikramSambatOfDate(today);
    const days = day ? bikramSambatMonthDays(day.year, day.month) : [];

    return { from: days[0] ?? today, to: days.at(-1) ?? today };
  }

  return { from: sunday, to: addDays(sunday, WEEK - 1) };
}
