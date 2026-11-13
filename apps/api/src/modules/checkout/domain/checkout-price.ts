import { isHomeNumber, PROMO_DISCOUNT_TYPES } from '@mela/contracts';
import {
  calculatePrice,
  type Discount,
  type FeeMode,
  type FeeSchedule,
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
  feePercentBp: number;
  feeFixedMinor: number;
  feeCapMinor: number;
  smsFeeHomeMinor: number | null;
  smsFeeAbroadMinor: number | null;
};

/** The schedule the checkout was opened on (decision 495), which the order records too. */
export function feeScheduleOf({ feePercentBp, feeFixedMinor, feeCapMinor }: Priced): FeeSchedule {
  return { percentBp: feePercentBp, fixedMinor: feeFixedMinor, capMinor: feeCapMinor };
}

function discountFrom({ discountType, discountValue }: Priced): Discount | null {
  return discountType === null || discountValue === null
    ? null
    : discountOf(z.enum(PROMO_DISCOUNT_TYPES).parse(discountType), discountValue);
}

/**
 * The paid channel the order's tickets will go on, which the buyer pays for (decision 453): only a
 * proved number, priced at home or abroad at the prices the checkout was opened on (decision 495).
 * The calculation charges nothing on a free order. A channel with no price here was never offered,
 * so it is a bug, never free.
 */
function messageOf(record: Priced): MessageChoice | null {
  const { phone, phoneChannel, phoneVerifiedAt, currency } = record;

  if (phoneChannel === null || phoneVerifiedAt === null) {
    return null;
  }

  const feeMinor = isHomeNumber(phone, currency)
    ? record.smsFeeHomeMinor
    : record.smsFeeAbroadMinor;

  if (feeMinor === null) {
    throw new RangeError(`No ${phoneChannel} fee in ${currency}`);
  }

  return { channel: phoneChannel, feeMinor };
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
    // The organisation's fee in this currency when the checkout opened (decisions 432 and 495).
    feeSchedule: feeScheduleOf(record),
    vatRateBp,
    message: messageOf(record),
  });
}

/** What the order costs before any message fee: zero is a free order, which is email only. */
export function payableOf(price: PriceResult): number {
  return price.totalMinor - price.messageFeeMinor;
}

type Contact = Pick<Priced, 'phone' | 'phoneChannel' | 'phoneVerifiedAt'>;

/**
 * Whether a change to who is texted changes what the buyer pays, which is the message fee. A
 * payment already made is for the old total, so it has to go before such a change is saved.
 */
export function repricedBy(record: Priced, contact: Contact): boolean {
  return priceOf(record).totalMinor !== priceOf({ ...record, ...contact }).totalMinor;
}
