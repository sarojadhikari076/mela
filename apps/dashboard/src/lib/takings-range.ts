import { addDays, bikramSambatMonthDays, bikramSambatOfDate } from '@mela/i18n';

import { weekdayOf } from './venue-calendar';

/** The takings a cashier counts against: today's till, this week's, or this BS month's. */
export const TAKINGS_RANGES = ['today', 'week', 'month'] as const;

export type TakingsRange = (typeof TAKINGS_RANGES)[number];

export const readTakingsRange = (value: string | undefined): TakingsRange =>
  value === 'week' || value === 'month' ? value : 'today';

/**
 * The days a range covers, up to today in Nepal (decision 825): the week from its Sunday, which
 * starts Nepal's week, and the month from the first of the Bikram Sambat month a palace keeps its
 * books by.
 */
export function takingsDays(range: TakingsRange, today: string): { from: string; to: string } {
  if (range === 'week') {
    return { from: addDays(today, -weekdayOf(today)), to: today };
  }

  if (range === 'month') {
    const day = bikramSambatOfDate(today);
    const first = day ? bikramSambatMonthDays(day.year, day.month)[0] : undefined;

    return { from: first ?? today, to: today };
  }

  return { from: today, to: today };
}
