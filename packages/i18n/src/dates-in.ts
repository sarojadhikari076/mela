import type { Language } from './bikram-sambat.js';
import {
  HOME_TIME_ZONE,
  formatDateTime,
  formatLongDate,
  formatTime,
  timeZoneLabel,
} from './format.js';
import {
  formatNepaliDate,
  formatNepaliDay,
  formatNepaliTime,
  nepaliDateLeaf,
} from './nepali-dates.js';

/** Where to read the clock, and the language to say it in. */
type DateArgs = { timeZone?: string; language: Language };

/**
 * Dates as the dashboard's records say them, in the reader's language (decision 442): when an
 * order was placed, a code expires, a member joined. Unlike an event's own day, these carry no
 * Bikram Sambat beside them. Nepali is written by our own code, never by `Intl`, so the server and
 * a browser with no Nepali data write the same characters (decision 440).
 */

/** "14 Apr 2026", or "२०२६ अप्रिल १४". */
export function formatDateIn(
  value: Date | string,
  { timeZone = HOME_TIME_ZONE, language }: DateArgs,
): string {
  return language === 'ne'
    ? formatNepaliDate(value, timeZone)
    : new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone }).format(new Date(value));
}

/** "Tue, 14 Apr 2026", or "२०२६ अप्रिल १४" with its weekday, as a heading says a day. */
export function formatLongDateIn(
  value: Date | string,
  { timeZone = HOME_TIME_ZONE, language }: DateArgs,
): string {
  return language === 'ne' ? formatNepaliDay(value, timeZone) : formatLongDate(value, { timeZone });
}

/** "18:00", or "१८:००". */
export function formatTimeIn(
  value: Date | string,
  { timeZone = HOME_TIME_ZONE, language }: DateArgs,
): string {
  return language === 'ne' ? formatNepaliTime(value, timeZone) : formatTime(value, { timeZone });
}

/** "14 Apr 2026, 18:00 BST", or "२०२६ अप्रिल १४, १८:०० BST": the zone stays as English writes it. */
export function formatDateTimeIn(
  value: Date | string,
  { timeZone = HOME_TIME_ZONE, language }: DateArgs,
): string {
  return language === 'ne'
    ? `${formatNepaliDate(value, timeZone)}, ${formatNepaliTime(value, timeZone)} ${timeZoneLabel(value, timeZone)}`
    : formatDateTime(value, { timeZone });
}

/** A day's month, date and weekday, each short, as a calendar leaf shows them. */
export type DateLeaf = { month: string; day: string; weekday: string };

/**
 * A day as a phone's lists lead with it (decision 1015): "Apr", "12" and "Sat" on a leaf beside an
 * event or a function, or "अप्रिल", "१२" and "शनि", so the row's own line needn't spell the date.
 */
export function dateLeafIn(
  value: Date | string,
  { timeZone = HOME_TIME_ZONE, language }: DateArgs,
): DateLeaf {
  if (language === 'ne') {
    return nepaliDateLeaf(value, timeZone);
  }

  const instant = new Date(value);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-GB', { ...options, timeZone }).format(instant);

  return {
    month: part({ month: 'short' }),
    day: part({ day: 'numeric' }),
    weekday: part({ weekday: 'short' }),
  };
}
