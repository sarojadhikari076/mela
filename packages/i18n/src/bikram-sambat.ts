import NepaliDate from 'nepali-date-converter';

import { formatLongDate, formatTime } from './format.js';

/** Where Bikram Sambat is the calendar people date things by (decision 439). */
export const NEPAL_TIME_ZONE = 'Asia/Kathmandu';

type Language = 'en' | 'ne';

/**
 * As Nepali calendars such as Hamro Patro spell them, rather than the library's formal Sanskrit
 * (आश्विन, चैत्र), which nobody writes on a poster. Baisakh first.
 */
const MONTHS: Record<Language, readonly string[]> = {
  en: [
    'Baisakh',
    'Jestha',
    'Asar',
    'Shrawan',
    'Bhadra',
    'Asoj',
    'Kartik',
    'Mangsir',
    'Poush',
    'Magh',
    'Falgun',
    'Chaitra',
  ],
  ne: [
    'बैशाख',
    'जेठ',
    'असार',
    'साउन',
    'भदौ',
    'असोज',
    'कार्तिक',
    'मंसिर',
    'पुष',
    'माघ',
    'फागुन',
    'चैत',
  ],
};

const NEPALI_DIGITS = '०१२३४५६७८९';

function inNepaliDigits(value: number): string {
  return String(value).replace(/\d/g, (digit) => NEPALI_DIGITS[Number(digit)] ?? digit);
}

/** The calendar day it is in Nepal at that moment, as numbers, whatever zone this machine is in. */
const nepalDay = new Intl.DateTimeFormat('en-US', {
  timeZone: NEPAL_TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

function dayInNepal(value: Date | string): { year: number; month: number; day: number } {
  const parts = new Map(
    nepalDay.formatToParts(new Date(value)).map(({ type, value: part }) => [type, Number(part)]),
  );

  return {
    year: parts.get('year') ?? 0,
    month: parts.get('month') ?? 0,
    day: parts.get('day') ?? 0,
  };
}

type BikramSambatOptions = { timeZone: string; language?: Language };

/**
 * The day in Bikram Sambat, such as "1 Baisakh 2083 BS", or "१ बैशाख २०८३" in Nepali. Null for a
 * time anywhere but Nepal, where AD alone is what people expect, and for a day beyond the
 * library's table (BS 2000 to 2090), rather than a guess.
 *
 * The library reads a date with the machine's local getters, so it is handed local midnight of
 * Nepal's day, which reads back as that day in any timezone. Converting the instant itself would
 * give a server in UTC and a browser in Sydney different days near midnight.
 */
export function bikramSambatFor(
  value: Date | string,
  { timeZone, language = 'en' }: BikramSambatOptions,
): string | null {
  if (timeZone !== NEPAL_TIME_ZONE) {
    return null;
  }

  const { year, month, day } = dayInNepal(value);
  let date: { year: number; month: number; date: number };

  try {
    date = new NepaliDate(new Date(year, month - 1, day)).getBS();
  } catch {
    // The library throws for any day outside its table, and that is the only thing it throws for.
    return null;
  }

  const name = MONTHS[language][date.month] ?? '';

  return language === 'ne'
    ? `${inNepaliDigits(date.date)} ${name} ${inNepaliDigits(date.year)}`
    : `${String(date.date)} ${name} ${String(date.year)} BS`;
}

/** Where a time is, which decides whether Nepal's date goes beside it. */
type ZoneArgs = { timeZone: string };

/** `text`, which already says the day in AD, with Nepal's date after it when it is in Nepal. */
export function withBikramSambat(
  text: string,
  value: Date | string,
  { timeZone }: ZoneArgs,
): string {
  const nepali = bikramSambatFor(value, { timeZone });

  return nepali === null ? text : `${text} · ${nepali}`;
}

/** When an event starts, as tickets, checkout and emails say it: "Tue, 14 Apr 2026, 18:00". */
export function formatEventStart(value: Date | string, { timeZone }: ZoneArgs): string {
  return withBikramSambat(
    `${formatLongDate(value, { timeZone })}, ${formatTime(value, { timeZone })}`,
    value,
    { timeZone },
  );
}
