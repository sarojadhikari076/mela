import { SALES_RANGES, SUPPORTED_CURRENCIES, type CurrencyCode } from '@mela/contracts';
import type { useTranslations } from 'next-intl';

/** The `charts` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type ChartWords = ReturnType<typeof useTranslations<'charts'>>;

const DEFAULT_DAYS = 30;

/** Undefined means all time. Anything else in the address falls back to the default. */
export function readSalesRange(days: string | string[] | undefined): number | undefined {
  if (days === 'all') {
    return undefined;
  }

  const wanted = Number(days);

  return (SALES_RANGES as readonly number[]).includes(wanted) ? wanted : DEFAULT_DAYS;
}

/** Finishes a sentence, such as "No sales in the last 30 days". */
export function describeRange(days: number | undefined, t: ChartWords): string {
  return days === undefined ? t('periodAll') : t('periodDays', { count: days });
}

export function rangeLabel(days: number | undefined, t: ChartWords): string {
  return days === undefined ? t('allTime') : t('labelDays', { count: days });
}

/**
 * A currency from the address. Undefined, or anything Mela doesn't sell in, leaves the choice to
 * the API, which answers in the main one (decision 431).
 */
export function readCurrency(value: string | string[] | undefined): CurrencyCode | undefined {
  return SUPPORTED_CURRENCIES.find((code) => code === value);
}
