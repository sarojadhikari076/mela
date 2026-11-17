import { BASIS_POINTS, MINUTES_IN_A_DAY, type Language } from '@mela/contracts';
import { inNepaliDigits } from '@mela/i18n';

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const PERCENT = /^\d{1,3}(?:\.\d{1,2})?$/;

/** "18:30" as minutes after midnight, or null for anything that isn't a time of day. */
export function minutesOf(time: string): number | null {
  const match = TIME.exec(time.trim());

  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Minutes after midnight, a day or more on included, back to "18:30" for a time field. */
export function timeOf(minutes: number): string {
  const inDay = minutes % MINUTES_IN_A_DAY;
  const hours = String(Math.floor(inDay / 60)).padStart(2, '0');

  return `${hours}:${String(inDay % 60).padStart(2, '0')}`;
}

/**
 * A shift's end as it is stored (decision 672): a time at or before the start runs past midnight,
 * so 18:00 to 01:00 ends at 1500, a day on. The form asks two times of day, as a manager says them.
 */
export function shiftEnd(startMinute: number, endTime: number): number {
  return endTime > startMinute ? endTime : endTime + MINUTES_IN_A_DAY;
}

/** Whether a shift runs into the next day, which the list says in words. */
export const endsNextDay = (endMinute: number) => endMinute > MINUTES_IN_A_DAY;

/** "25" or "12.5" as basis points, or null. A percentage is how a palace says a rise. */
export function basisPointsOf(percent: string): number | null {
  const text = percent.trim();

  if (!PERCENT.test(text)) {
    return null;
  }

  const basisPoints = Math.round(Number(text) * 100);

  return basisPoints <= BASIS_POINTS ? basisPoints : null;
}

/** Basis points back to the percentage a form shows: 2500 is "25", 1250 is "12.5". */
export const percentOf = (basisPoints: number) => String(basisPoints / 100);

/**
 * A shift's time of day as the account reads it: "6:00 pm" in English, "१८:००" in Nepali on the
 * 24-hour clock, as `formatNepaliTime` writes one. Written by us rather than by `Intl`, so the
 * server and a browser with no Nepali write the same characters (decision 440).
 */
export function clockTime(minutes: number, language: Language): string {
  if (language === 'ne') {
    return inNepaliDigits(timeOf(minutes));
  }

  const inDay = minutes % MINUTES_IN_A_DAY;
  const hour = Math.floor(inDay / 60);
  const minute = String(inDay % 60).padStart(2, '0');

  return `${String(hour % 12 === 0 ? 12 : hour % 12)}:${minute} ${hour < 12 ? 'am' : 'pm'}`;
}

/** "25%", or "२५%" in Nepali, for a rise kept in basis points. */
export function percentText(basisPoints: number, language: Language): string {
  const text = `${percentOf(basisPoints)}%`;

  return language === 'ne' ? inNepaliDigits(text) : text;
}
