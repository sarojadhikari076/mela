import { isHomeNumber, PROMO_DISCOUNT_TYPES } from '@mela/contracts';
import {
  calculatePrice,
  feeScheduleFor,
  type Discount,
  type FeeMode,
  type MessageChoice,
  type PriceResult,
} from '@mela/pricing';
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
  phone: string;
  phoneChannel: string | null;
  phoneVerifiedAt: Date | null;
};

function discountFrom({ discountType, discountValue }: Priced): Discount | null {
  return discountType === null || discountValue === null
    ? null
    : discountOf(z.enum(PROMO_DISCOUNT_TYPES).parse(discountType), discountValue);
}

/**
 * The paid channel the order's tickets will go on, which the buyer pays for (decision 453): only a
 * proved number, priced at home or abroad. The calculation charges nothing on a free order.
 */
function messageOf({
  phone,
  phoneChannel,
  phoneVerifiedAt,
  currency,
}: Priced): MessageChoice | null {
  return phoneChannel === null || phoneVerifiedAt === null
    ? null
    : { channel: phoneChannel, destination: isHomeNumber(phone, currency) ? 'HOME' : 'ABROAD' };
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
    // Each currency has its own fee (decision 432); the checkout carries its event's.
    feeSchedule: feeScheduleFor(currency),
    vatRateBp,
    message: messageOf(record),
  });
}

/** What the order costs before any message fee: zero is a free order, which is email only. */
export function payableOf(price: PriceResult): number {
  return price.totalMinor - price.messageFeeMinor;
}
