import type { Language } from '@mela/contracts';
import {
  bikramSambatMonth,
  bikramSambatOfDate,
  dateInNepal,
  formatTimeIn,
  inNepaliDigits,
  NEPAL_TIME_ZONE,
} from '@mela/i18n';

/**
 * A booking's day as a palace says it (doc 22): Bikram Sambat first, "9 Mangsir 2083", with the AD
 * day beside it. Written by us from the calendar day, never through `Intl` and a zone, so a server
 * in UTC and a phone in Kathmandu write the same thing (decision 440).
 */

const WEEKDAYS: Record<Language, readonly string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ne: ['आइत', 'सोम', 'मंगल', 'बुध', 'बिही', 'शुक्र', 'शनि'],
};

/** The AD months, as each language writes them under a BS date. */
const AD_MONTHS: Record<Language, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ne: [
    'जनवरी',
    'फेब्रुअरी',
    'मार्च',
    'अप्रिल',
    'मे',
    'जुन',
    'जुलाई',
    'अगस्ट',
    'सेप्टेम्बर',
    'अक्टोबर',
    'नोभेम्बर',
    'डिसेम्बर',
  ],
};

const digits = (value: number, language: Language) =>
  language === 'ne' ? inNepaliDigits(value) : String(value);

/** "9 Mangsir 2083", or "९ मंसिर २०८३". The AD date itself outside the BS table. */
export function bsDate(date: string, language: Language): string {
  const day = bikramSambatOfDate(date);

  return day
    ? `${digits(day.day, language)} ${bikramSambatMonth(day.month, language)} ${digits(day.year, language)}`
    : date;
}

/** "Wed 25 Nov", or "बुध २५ नोभेम्बर": the AD day under a BS one, in the same language. */
export function adDay(date: string, language: Language): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();

  return `${WEEKDAYS[language][weekday] ?? ''} ${digits(day, language)} ${AD_MONTHS[language][month - 1] ?? ''}`;
}

/** "Mangsir 2083", a calendar's heading. */
export function bsMonthTitle(year: number, month: number, language: Language): string {
  return `${bikramSambatMonth(month, language)} ${digits(year, language)}`;
}

/** The month before or after, across a year's end. */
export function stepMonth(
  year: number,
  month: number,
  by: -1 | 1,
): { year: number; month: number } {
  const index = year * 12 + (month - 1) + by;

  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** An instant as a palace reads it: its BS day in Nepal and the time, "12 Mangsir 2083, 14:05". */
export function whenInNepal(value: string, language: Language): string {
  const time = formatTimeIn(value, { timeZone: NEPAL_TIME_ZONE, language });

  return `${bsDate(dateInNepal(new Date(value)), language)}, ${time}`;
}
