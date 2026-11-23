import {
  bikramSambatMonth,
  bikramSambatOfDate,
  bsDate,
  dateInNepal,
  formatTimeIn,
  inNepaliDigits,
  NEPAL_TIME_ZONE,
} from '@mela/i18n';
import { useLocale, useNow } from 'use-intl';

/**
 * A Nepali day as a list's row writes it (decision 1015): "17 Mangsir", its year only when it
 * isn't this one, so the line fits a phone. A booking's own page says the AD day beside it.
 */
export function useShortDay(): (adDay: string) => string {
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const thisYear = bikramSambatOfDate(dateInNepal(useNow()))?.year;
  const digits = (value: number) => (language === 'ne' ? inNepaliDigits(value) : String(value));

  return (adDay) => {
    const day = bikramSambatOfDate(adDay);

    if (!day) {
      return bsDate(adDay, language);
    }

    const month = `${digits(day.day)} ${bikramSambatMonth(day.month, language)}`;

    return day.year === thisYear ? month : `${month} ${digits(day.year)}`;
  };
}

/** A moment in Nepal as a row writes it: "5 Mangsir, 06:53". */
export function useShortWhen(): (instant: string) => string {
  const language = useLocale() === 'ne' ? 'ne' : 'en';
  const day = useShortDay();

  return (instant) =>
    `${day(dateInNepal(new Date(instant)))}, ${formatTimeIn(instant, { timeZone: NEPAL_TIME_ZONE, language })}`;
}
