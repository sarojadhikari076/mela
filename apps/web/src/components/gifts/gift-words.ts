'use client';

import { languageOf, toCurrencyCode } from '@mela/contracts';
import { formatMoney, LANGUAGE_LOCALES } from '@mela/i18n';
import { useLocale } from 'next-intl';

import { bsDay } from '../../lib/palace-dates';

/** Where the family's functions are, so a gift's time reads as the hall's clock did. */
const NEPAL = 'Asia/Kathmandu';

/** Rupees as the family reads them, written whole (decision 731). */
export function useRupees(currency: string) {
  const code = toCurrencyCode(currency);

  return (amountMinor: number) => formatMoney({ amountMinor, currency: code });
}

/** A gift's day in Bikram Sambat and its time at the hall, in the page's own language. */
export function useWrittenAt() {
  const language = languageOf(useLocale());
  const clock = new Intl.DateTimeFormat(LANGUAGE_LOCALES[language], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: NEPAL,
  });
  const dayOf = (iso: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: NEPAL }).format(new Date(iso));

  return {
    language,
    time: (iso: string) => clock.format(new Date(iso)),
    day: (iso: string) => bsDay(dayOf(iso), language),
  };
}
