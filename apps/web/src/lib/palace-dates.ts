import type { Language } from '@mela/contracts';
import {
  bikramSambatMonth,
  bikramSambatOfDate,
  inNepaliDigits,
  LANGUAGE_LOCALES,
} from '@mela/i18n';

const MINUTES_IN_A_DAY = 1_440;

/** A number in the reader's own digits: Devanagari on a Nepali page. */
export const digits = (value: number | string, language: Language) =>
  language === 'ne' ? inNepaliDigits(value) : String(value);

/** "9 Mangsir 2083", written from the calendar day itself, as the family's patro reads it. */
export function bsDay(date: string, language: Language): string {
  const day = bikramSambatOfDate(date);

  return day
    ? `${digits(day.day, language)} ${bikramSambatMonth(day.month, language)} ${digits(day.year, language)}`
    : date;
}

/** "17:00", a shift's time of day, in the family's digits. */
export function shiftClock(minutes: number, language: Language): string {
  const inDay = minutes % MINUTES_IN_A_DAY;
  const hours = String(Math.floor(inDay / 60)).padStart(2, '0');

  return digits(`${hours}:${String(inDay % 60).padStart(2, '0')}`, language);
}

/** "Thu 3 Dec": the same calendar day in AD, beside the BS one, for a reader who keeps both. */
export function adDay(date: string, language: Language): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);

  return new Intl.DateTimeFormat(LANGUAGE_LOCALES[language], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(Date.UTC(year, month - 1, day));
}
