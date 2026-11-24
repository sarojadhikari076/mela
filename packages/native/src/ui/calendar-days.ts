import type { Language } from '@mela/contracts';
import { adMonthSpan, bikramSambatMonth, bikramSambatOfDate, inNepaliDigits } from '@mela/i18n';

/*
 * The calendar's arithmetic (decision 1080): days as the API keeps them, "2026-12-12", months
 * stepped across a year's end, a month's weeks laid out a row of seven, and the words over them.
 * Plain dates in UTC, so no phone's own zone can move a day.
 */

/** A day as the API and the forms keep it: "2026-12-12". */
export type IsoDay = string;

export type Month = { year: number; month: number };

const pad = (value: number) => String(value).padStart(2, '0');

export function isoOf(year: number, month: number, day: number): IsoDay {
  return `${String(year)}-${pad(month)}-${pad(day)}`;
}

export function monthOf(day: IsoDay): Month {
  return { year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) };
}

export function step({ year, month }: Month, by: -1 | 1): Month {
  const index = year * 12 + (month - 1) + by;

  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export function daysIn({ year, month }: Month): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The month's days in weeks of seven, blank before the first and after the last. */
export function weeksOf(shown: Month, weekStartsOn: 0 | 1): (IsoDay | null)[][] {
  const first = new Date(Date.UTC(shown.year, shown.month - 1, 1)).getUTCDay();
  const lead = (first - weekStartsOn + 7) % 7;
  const cells: (IsoDay | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysIn(shown) }, (_, index) =>
      isoOf(shown.year, shown.month, index + 1),
    ),
  ];

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));
}

export function monthTitle(shown: Month, language: Language): string {
  const first = isoOf(shown.year, shown.month, 1);

  if (language === 'ne') {
    return adMonthSpan(first, first, language);
  }

  return new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${first}T12:00:00Z`));
}

/** The BS months a shown AD month runs across, "Mangsir–Poush 2083", under its title. */
export function bikramSambatSpan(shown: Month, language: Language): string | null {
  const first = bikramSambatOfDate(isoOf(shown.year, shown.month, 1));
  const last = bikramSambatOfDate(isoOf(shown.year, shown.month, daysIn(shown)));

  if (!first || !last) {
    return null;
  }

  const year = language === 'ne' ? inNepaliDigits(last.year) : String(last.year);
  const from = bikramSambatMonth(first.month, language);
  const to = bikramSambatMonth(last.month, language);

  return first.month === last.month ? `${from} ${year}` : `${from}–${to} ${year}`;
}

export const digits = (value: number, language: Language) =>
  language === 'ne' ? inNepaliDigits(value) : String(value);
