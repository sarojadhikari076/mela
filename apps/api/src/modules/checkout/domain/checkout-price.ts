import { PROMO_DISCOUNT_TYPES } from '@ticketpulse/contracts';
import {
  calculatePrice,
  STANDARD_FEE_SCHEDULE,
  type Discount,
  type FeeMode,
  type PriceResult,
} from '@ticketpulse/pricing';
import { z } from 'zod';

import { discountOf } from '../../promotions/index.js';

type Priced = {
  items: { ticketTypeId: string; unitPriceMinor: number; quantity: number }[];
  currency: string;
  feeMode: string;
  vatRateBp: number;
  discountType: string | null;
  discountValue: number | null;
  discountTicketTypeIds: string[];
};

function discountFrom({ discountType, discountValue }: Priced): Discount | null {
  return discountType === null || discountValue === null
    ? null
    : discountOf(z.enum(PROMO_DISCOUNT_TYPES).parse(discountType), discountValue);
}

/** Worked out again each time, so one calculation decides what's shown, charged and recorded. */
export function priceOf(record: Priced): PriceResult {
  const { items, currency, feeMode, vatRateBp, discountTicketTypeIds } = record;
  const discount = discountFrom(record);

  return calculatePrice({
    lines: items.map(({ ticketTypeId, unitPriceMinor, quantity }) => ({
      unitPriceMinor,
      quantity,
      ...(discount && discountTicketTypeIds.includes(ticketTypeId) && { discount }),
    })),
    currency,
    feeMode: feeMode as FeeMode,
    feeSchedule: STANDARD_FEE_SCHEDULE,
    vatRateBp,
  });
}
