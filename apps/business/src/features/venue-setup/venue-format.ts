import { MINUTES_IN_A_DAY, type Language } from '@mela/contracts';
import { inNepaliDigits, timeOf } from '@mela/i18n';

/**
 * A shift's time of day on the 24-hour clock, as the palace's other screens write one (decision
 * 1015): "18:00", or "१८:००" in Nepali. It belongs to no day and no zone, so no clock converts it.
 */
export function clock(minutes: number, language: Language): string {
  const time = timeOf(minutes % MINUTES_IN_A_DAY);

  return language === 'ne' ? inNepaliDigits(time) : time;
}
