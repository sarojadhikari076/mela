import { MINUTES_IN_A_DAY, type Language } from '@mela/contracts';
import { inNepaliDigits, percentFieldText, timeOf } from '@mela/i18n';

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** "18:30" as minutes after midnight, or null for anything that isn't a time of day. */
export function minutesOf(time: string): number | null {
  const match = TIME.exec(time.trim());

  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Minutes after midnight back to "18:30" for a time field: `@mela/i18n`'s, shared with the app. */
export { timeOf };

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
  const text = `${percentFieldText(basisPoints)}%`;

  return language === 'ne' ? inNepaliDigits(text) : text;
}
