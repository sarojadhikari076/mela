import { bikramSambatMonthDays, bikramSambatOfDate } from '@mela/i18n';

/** A Nepali month a municipality's return covers: its first day, and its last or today. */
export type TaxPeriod = { key: string; year: number; month: number; from: string; to: string };

/**
 * The Nepali months up to the one today falls in, the latest first, as the days the API takes
 * (`YYYY-MM-DD`, in Nepal). A month still running ends today. Empty outside the calendar's table.
 */
export function recentTaxPeriods(today: string, count: number): TaxPeriod[] {
  const now = bikramSambatOfDate(today);

  if (now === null) {
    return [];
  }

  return Array.from({ length: count }, (_, back) => {
    const total = now.year * 12 + (now.month - 1) - back;
    const year = Math.floor(total / 12);
    const month = (total % 12) + 1;
    const days = bikramSambatMonthDays(year, month);
    const first = days[0] ?? today;
    const last = days.at(-1) ?? today;

    return {
      key: `${String(year)}-${String(month)}`,
      year,
      month,
      from: first,
      to: last > today ? today : last,
    };
  });
}
