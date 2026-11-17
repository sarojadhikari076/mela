import NepaliDate from 'nepali-date-converter';

import {
  formatDateTime,
  formatDayMonth,
  formatLongDate,
  formatTime,
  timeZoneLabel,
} from './format.js';
import {
  formatNepaliDay,
  formatNepaliDayMonth,
  formatNepaliTime,
  inNepaliDigits,
} from './nepali-dates.js';

/** Where Bikram Sambat is the calendar people date things by (decision 439). */
export const NEPAL_TIME_ZONE = 'Asia/Kathmandu';

export type Language = 'en' | 'ne';

/**
 * The `Intl` locale for each language, for names a browser may know, such as countries. Never for
 * dates: those are written by `nepali-dates.ts`, so they come out the same in any browser.
 */
export const LANGUAGE_LOCALES: Record<Language, string> = { en: 'en-GB', ne: 'ne-NP' };

/**
 * The digits a message writes a number in, named rather than left to the locale. A browser with
 * no Nepali data writes `ne` numbers in Latin digits, unlike the server, so a page drawn on one and
 * hydrated on the other would disagree; with the numbering system named, every browser writes
 * Devanagari for Nepali (decision 442).
 */
export const NUMBERING_SYSTEMS: Record<Language, 'latn' | 'deva'> = { en: 'latn', ne: 'deva' };

/** next-intl's global formats: `{count, number, count}` in a message, wherever `#` would go. */
export function messageFormats(language: Language) {
  return { number: { count: { numberingSystem: NUMBERING_SYSTEMS[language] } } };
}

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

/** A month by its number, 1 for Baisakh to 12 for Chaitra, as calendars spell it (decision 673). */
export function bikramSambatMonth(month: number, language: Language = 'en'): string {
  return MONTHS[language][month - 1] ?? String(month);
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

/** Shrawan, the fourth month counting Baisakh as the first, when Nepal's fiscal year begins. */
const SHRAWAN = 3;

/**
 * Nepal's fiscal year for a moment, such as "2083/84": from 1 Shrawan to the end of Asar, on the
 * day it is in Nepal. What a tax invoice is numbered within (decision 468). Throws for a day
 * outside the converter's table (BS 2000 to 2090), since an invoice can't be numbered by a guess.
 */
export function nepaliFiscalYear(value: Date | string): string {
  const { year, month, day } = dayInNepal(value);
  const date = new NepaliDate(new Date(year, month - 1, day)).getBS();
  const first = date.month >= SHRAWAN ? date.year : date.year - 1;

  return `${String(first)}/${String((first + 1) % 100).padStart(2, '0')}`;
}

/** Where a time is, which decides whether Nepal's date goes beside it, and the page's language. */
type ZoneArgs = { timeZone: string; language?: Language };

/** `text`, which already says the day in AD, with Nepal's date after it when it is in Nepal. */
export function withBikramSambat(
  text: string,
  value: Date | string,
  { timeZone, language = 'en' }: ZoneArgs,
): string {
  const nepali = bikramSambatFor(value, { timeZone, language });

  return nepali === null ? text : `${text} · ${nepali}`;
}

/**
 * An event's date for a screen: the one line to show, and Nepal's date for it where the event is
 * in Nepal. Two calendars on one line wrapped every row they were in, so a screen shows `text` and
 * keeps `also` for a second, quieter line or a hover (decision 603). Emails, PDFs and SMS have no
 * hover and no second line, and write both with the `formatEvent…` functions below.
 */
export type EventDate = { text: string; also: string | null };

function eventDate(text: string, value: Date | string, zone: ZoneArgs): EventDate {
  return { text, also: bikramSambatFor(value, zone) };
}

const joined = ({ text, also }: EventDate): string => (also === null ? text : `${text} · ${also}`);

/** The day an event is on, as a card says it: "Sat, 20 Mar 2027". */
export function eventDay(value: Date | string, { timeZone, language = 'en' }: ZoneArgs): EventDate {
  const day =
    language === 'ne' ? formatNepaliDay(value, timeZone) : formatLongDate(value, { timeZone });

  return eventDate(day, value, { timeZone, language });
}

/**
 * When an event starts, as tickets and checkout say it: "Tue, 14 Apr 2026, 18:00", or in Nepali
 * "२०२६ अप्रिल १४, मङ्गल, १८:००".
 */
export function eventStart(
  value: Date | string,
  { timeZone, language = 'en' }: ZoneArgs,
): EventDate {
  const start =
    language === 'ne'
      ? `${formatNepaliDay(value, timeZone)}, ${formatNepaliTime(value, timeZone)}`
      : `${formatLongDate(value, { timeZone })}, ${formatTime(value, { timeZone })}`;

  return eventDate(start, value, { timeZone, language });
}

/**
 * When, with the zone it is in, as an event's page says it: "20 Mar 2027, 18:00 GMT+5:45". The
 * zone stays as `Intl` writes it in English, which is how Nepal sees it written too.
 */
export function eventWhen(
  value: Date | string,
  { timeZone, language = 'en' }: ZoneArgs,
): EventDate {
  const when =
    language === 'ne'
      ? `${formatNepaliDay(value, timeZone)}, ${formatNepaliTime(value, timeZone)} ${timeZoneLabel(value, timeZone)}`
      : formatDateTime(value, { timeZone });

  return eventDate(when, value, { timeZone, language });
}

/** Both calendars on one line, for an email, a PDF or an SMS: "Sat, 20 Mar 2027 · 6 Chaitra 2083 BS". */
export function formatEventDay(value: Date | string, zone: ZoneArgs): string {
  return joined(eventDay(value, zone));
}

export function formatEventStart(value: Date | string, zone: ZoneArgs): string {
  return joined(eventStart(value, zone));
}

export function formatEventWhen(value: Date | string, zone: ZoneArgs): string {
  return joined(eventWhen(value, zone));
}

/** "3 Jul", or "जुलाई ३" in Nepali, for a chart's axis: the day alone, with no Bikram Sambat. */
export function formatDayMonthIn(
  value: Date | string,
  { timeZone, language = 'en' }: ZoneArgs,
): string {
  return language === 'ne'
    ? formatNepaliDayMonth(value, timeZone)
    : formatDayMonth(value, { timeZone });
}
