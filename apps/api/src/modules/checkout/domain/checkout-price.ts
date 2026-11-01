import {
  calculatePrice,
  STANDARD_FEE_SCHEDULE,
  type FeeMode,
  type PriceResult,
} from '@ticketpulse/pricing';

type Priced = {
  items: { unitPriceMinor: number; quantity: number }[];
  currency: string;
  feeMode: string;
  vatRateBp: number;
};

/** Worked out again each time, so one calculation decides what's shown, charged and recorded. */
export function priceOf({ items, currency, feeMode, vatRateBp }: Priced): PriceResult {
  return calculatePrice({
    lines: items.map(({ unitPriceMinor, quantity }) => ({ unitPriceMinor, quantity })),
    currency,
    feeMode: feeMode as FeeMode,
    feeSchedule: STANDARD_FEE_SCHEDULE,
    vatRateBp,
  });
}
