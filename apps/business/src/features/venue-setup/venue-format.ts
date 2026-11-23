import { BASIS_POINTS, MINUTES_IN_A_DAY, type Language } from '@mela/contracts';
import { inNepaliDigits, timeOf } from '@mela/i18n';
import { formatAmount } from '@mela/pricing';

const PERCENT = /^\d{1,3}(?:\.\d{1,2})?$/;

/**
 * A shift's end as it is stored (decision 672): a time at or before the start runs past midnight,
 * so 18:00 to 01:00 ends at 1500, a day on. The form asks two times of day, as a manager says them.
 */
export function shiftEnd(startMinute: number, endTime: number): number {
  return endTime > startMinute ? endTime : endTime + MINUTES_IN_A_DAY;
}

/** Whether a shift runs into the next day, which its row says in words. */
export const endsNextDay = (endMinute: number) => endMinute > MINUTES_IN_A_DAY;

/**
 * A shift's time of day on the 24-hour clock, as the palace's other screens write one (decision
 * 1015): "18:00", or "१८:००" in Nepali. It belongs to no day and no zone, so no clock converts it.
 */
export function clock(minutes: number, language: Language): string {
  const time = timeOf(minutes % MINUTES_IN_A_DAY);

  return language === 'ne' ? inNepaliDigits(time) : time;
}

/** "25" or "12.5" as basis points, or null. A percentage is how a palace says a share or a rise. */
export function basisPointsOf(percent: string): number | null {
  const text = percent.trim();

  if (!PERCENT.test(text)) {
    return null;
  }

  const basisPoints = Math.round(Number(text) * 100);

  return basisPoints <= BASIS_POINTS ? basisPoints : null;
}

/** Basis points back to the percentage a field shows: 2500 is "25", 1250 is "12.5". */
export const percentOf = (basisPoints: number) => String(basisPoints / 100);

/** An amount for a field, as a palace types one: "80000", or "1950.50" where there are paisa. */
export const amountText = (amountMinor: number) => formatAmount(amountMinor).replace(/\.00$/, '');
