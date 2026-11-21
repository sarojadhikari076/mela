import { addDays, bikramSambatMonthDays, bikramSambatOfDate } from './bikram-sambat-days.js';

/** The day of the week of an AD day, 0 for Sunday, which starts Nepal's week. */
export function weekdayOf(date: string): number {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);

  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** The takings a cashier counts against: today's till, this week's, or this BS month's. */
export const TAKINGS_RANGES = ['today', 'week', 'month'] as const;

export type TakingsRange = (typeof TAKINGS_RANGES)[number];

export const readTakingsRange = (value: string | undefined): TakingsRange =>
  value === 'week' || value === 'month' ? value : 'today';

/**
 * The days a range covers, up to today in Nepal (decision 825): the week from its Sunday, which
 * starts Nepal's week, and the month from the first of the Bikram Sambat month a palace keeps its
 * books by. The dashboard's Takings and Mela Business's read the same days (decision 999).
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
