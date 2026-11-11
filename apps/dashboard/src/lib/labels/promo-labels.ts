import type { PromoCodeView, PromoState } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import type { useTranslations } from 'next-intl';

const BASIS_POINTS_PER_PERCENT = 100;

/** The `promoLabels` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type PromoLabelWords = ReturnType<typeof useTranslations<'promoLabels'>>;

export const PROMO_STATE_COLORS: Record<PromoState, 'default' | 'success' | 'warning' | 'danger'> =
  {
    ACTIVE: 'success',
    PAUSED: 'warning',
    SCHEDULED: 'default',
    ENDED: 'default',
    USED_UP: 'danger',
  };

/** "10% off", or "£2.00 off each ticket", in the account's language; the amount as receipts say it. */
export function describeDiscount(
  { discountType, value, currency }: Pick<PromoCodeView, 'discountType' | 'value' | 'currency'>,
  t: PromoLabelWords,
): string {
  return discountType === 'PERCENT'
    ? t('percentOff', { percent: value / BASIS_POINTS_PER_PERCENT })
    : t('amountOff', { amount: formatMoney({ amountMinor: value, currency }) });
}
