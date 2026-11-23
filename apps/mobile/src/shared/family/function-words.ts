import { toCurrencyCode, type Language } from '@mela/contracts';
import {
  adDay,
  bsDate,
  dateInNepal,
  formatMoney,
  formatTimeIn,
  inNepaliDigits,
  NEPAL_TIME_ZONE,
  timeOf,
} from '@mela/i18n';
import { useLocale } from 'use-intl';

/**
 * A palace function's days, times and money as the family reads them (doc 22): the day in Bikram
 * Sambat first with its AD day beside it, written from the calendar day itself (decision 440); a
 * shift on the 24-hour clock; a moment at the hall in Nepal's clock; rupees written whole.
 */
export function useFunctionWords() {
  const language: Language = useLocale() === 'ne' ? 'ne' : 'en';
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);
  const clock = (minute: number) => digits(timeOf(minute));

  return {
    language,
    /** "9 Mangsir 2083" */
    bs: (date: string) => bsDate(date, language),
    /** "Wed 25 Nov" */
    ad: (date: string) => adDay(date, language),
    /** "18:30–23:00" */
    shift: (start: number, end: number) => `${clock(start)}–${clock(end)}`,
    /** The BS day a moment fell on at the hall. */
    dayOf: (instant: string) => bsDate(dateInNepal(new Date(instant)), language),
    /** The time a moment was at the hall. */
    timeOf: (instant: string) => formatTimeIn(instant, { timeZone: NEPAL_TIME_ZONE, language }),
    /** "Rs 5,001" */
    money: (amountMinor: number, currency = 'NPR') =>
      formatMoney({ amountMinor, currency: toCurrencyCode(currency) }),
    digits,
  };
}
