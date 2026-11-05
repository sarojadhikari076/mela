import type { PromoCodeView, PromoState } from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';

const BASIS_POINTS_PER_PERCENT = 100;

export const PROMO_STATE_LABELS: Record<PromoState, string> = {
  ACTIVE: 'Active',
  PAUSED: 'Paused',
  SCHEDULED: 'Scheduled',
  ENDED: 'Ended',
  USED_UP: 'Used up',
};

export const PROMO_STATE_COLORS: Record<PromoState, 'default' | 'success' | 'warning' | 'danger'> =
  {
    ACTIVE: 'success',
    PAUSED: 'warning',
    SCHEDULED: 'default',
    ENDED: 'default',
    USED_UP: 'danger',
  };

export function describeDiscount({
  discountType,
  value,
  currency,
}: Pick<PromoCodeView, 'discountType' | 'value' | 'currency'>): string {
  return discountType === 'PERCENT'
    ? `${String(value / BASIS_POINTS_PER_PERCENT)}% off`
    : `${formatMoney({ amountMinor: value, currency })} off each ticket`;
}
