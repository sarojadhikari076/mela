import { ORDER_STATUSES } from '@mela/contracts';
import type { useTranslations } from 'next-intl';

/** The `order` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type OrderWords = ReturnType<typeof useTranslations<'order'>>;

/** The status filter over a list of orders, in the reader's language. */
export function orderStatusFilter(t: OrderWords) {
  return {
    param: 'status',
    label: t('filter.status'),
    allLabel: t('filter.allStatuses'),
    options: ORDER_STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
  };
}

/**
 * When an order was paid for, as a range of days.
 *
 * Two parameters rather than one, because the alternative -- a name like `range=7d` -- would mean
 * a different week to whoever opened the link, and a download taken from the list would not match
 * the list. The presets write the dates out; see `day-range-filter.tsx`.
 */
export function orderPaidFilter(t: OrderWords) {
  return {
    kind: 'days',
    fromParam: 'from',
    toParam: 'to',
    label: t('filter.paid'),
    allLabel: t('filter.anyTime'),
  } as const;
}
