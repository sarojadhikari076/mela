/**
 * The calculation in docs/07-critical-flows.md. Raise this when a change would produce a
 * different result, because each order stores the version that priced it.
 */
export const PRICING_VERSION = 2;

const BASIS_POINTS = 10_000;

export type FeeMode = 'ABSORB' | 'PASS_ON';

export interface FeeSchedule {
  /** A percentage of the ticket price, in basis points. 150 is 1.5%. */
  readonly percentBp: number;
  readonly fixedMinor: number;
  /** The most one ticket can be charged. */
  readonly capMinor: number;
}

/** The Standard plan from docs/01-product-vision.md: 1.5% + 35p per paid ticket, capped at £5. */
export const STANDARD_FEE_SCHEDULE: FeeSchedule = { percentBp: 150, fixedMinor: 35, capMinor: 500 };

/** Comes off each ticket, so every ticket stays a whole amount, with its own fee and refund. */
export type Discount =
  | { readonly type: 'PERCENT'; readonly percentBp: number }
  | { readonly type: 'FIXED'; readonly amountMinor: number };

export interface PriceLine {
  readonly unitPriceMinor: number;
  readonly quantity: number;
  readonly discount?: Discount;
}

export interface PriceInput {
  readonly lines: readonly PriceLine[];
  readonly currency: string;
  readonly feeMode: FeeMode;
  readonly feeSchedule: FeeSchedule;
  readonly vatRateBp: number;
}

export interface PricedLine extends PriceLine {
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly buyerFeeMinor: number;
  readonly platformFeeMinor: number;
}

export interface PriceResult {
  readonly pricingVersion: number;
  readonly currency: string;
  readonly feeMode: FeeMode;
  readonly lines: readonly PricedLine[];
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly buyerFeeMinor: number;
  readonly platformFeeMinor: number;
  readonly vatMinor: number;
  readonly totalMinor: number;
}

export interface TicketQuote {
  readonly buyerPaysMinor: number;
  readonly organiserReceivesMinor: number;
}

/** Integer division, rounding half up, so no step ever touches a fraction of a minor unit. */
function divideRounded(numerator: number, denominator: number): number {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/** Rounded half up, and never more than the ticket costs. */
export function discountPerTicket(priceMinor: number, discount: Discount): number {
  const amount =
    discount.type === 'PERCENT'
      ? divideRounded(priceMinor * discount.percentBp, BASIS_POINTS)
      : discount.amountMinor;

  return Math.min(amount, priceMinor);
}

/** The fee on one ticket. Free tickets pay nothing, as the plan promises. */
export function platformFeePerTicket(priceMinor: number, schedule: FeeSchedule): number {
  if (priceMinor === 0) {
    return 0;
  }

  const percentage = divideRounded(priceMinor * schedule.percentBp, BASIS_POINTS);

  return Math.min(percentage + schedule.fixedMinor, schedule.capMinor);
}

/** An absorbed fee stops at the ticket price, because Stripe refuses a fee above the charge. */
function feeForMode(priceMinor: number, mode: FeeMode, schedule: FeeSchedule): number {
  const fee = platformFeePerTicket(priceMinor, schedule);

  return mode === 'ABSORB' ? Math.min(fee, priceMinor) : fee;
}

/** What one ticket costs the buyer all-in, and what the organiser keeps before Stripe's fees. */
export function quoteTicket(priceMinor: number, mode: FeeMode, schedule: FeeSchedule): TicketQuote {
  const fee = feeForMode(priceMinor, mode, schedule);

  return mode === 'PASS_ON'
    ? { buyerPaysMinor: priceMinor + fee, organiserReceivesMinor: priceMinor }
    : { buyerPaysMinor: priceMinor, organiserReceivesMinor: priceMinor - fee };
}

function assertLine({ unitPriceMinor, quantity }: PriceLine): void {
  if (!Number.isSafeInteger(unitPriceMinor) || unitPriceMinor < 0) {
    throw new RangeError(`A unit price must be a whole, positive amount, got ${unitPriceMinor}`);
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError(`A quantity must be a whole number above zero, got ${quantity}`);
  }
}

export function calculatePrice({
  lines,
  currency,
  feeMode,
  feeSchedule,
  vatRateBp,
}: PriceInput): PriceResult {
  if (lines.length === 0) {
    throw new RangeError('A price needs at least one line');
  }

  const priced = lines.map((line): PricedLine => {
    assertLine(line);

    const { unitPriceMinor, quantity, discount } = line;
    const discountPerUnit = discount ? discountPerTicket(unitPriceMinor, discount) : 0;
    // Doc 07: the fee comes after the discount, so a ticket made free pays none.
    const fee = feeForMode(unitPriceMinor - discountPerUnit, feeMode, feeSchedule);

    return {
      unitPriceMinor,
      quantity,
      ...(discount && { discount }),
      subtotalMinor: unitPriceMinor * quantity,
      discountMinor: discountPerUnit * quantity,
      platformFeeMinor: fee * quantity,
      buyerFeeMinor: feeMode === 'PASS_ON' ? fee * quantity : 0,
    };
  });

  const sum = (pick: (line: PricedLine) => number) =>
    priced.reduce((total, line) => total + pick(line), 0);

  const subtotalMinor = sum((line) => line.subtotalMinor);
  const discountMinor = sum((line) => line.discountMinor);
  const buyerFeeMinor = sum((line) => line.buyerFeeMinor);
  const chargedMinor = subtotalMinor - discountMinor;

  return {
    pricingVersion: PRICING_VERSION,
    currency,
    feeMode,
    lines: priced,
    subtotalMinor,
    discountMinor,
    buyerFeeMinor,
    platformFeeMinor: sum((line) => line.platformFeeMinor),
    // Prices include VAT, so this is the portion inside them, for reporting.
    vatMinor: divideRounded(chargedMinor * vatRateBp, BASIS_POINTS + vatRateBp),
    totalMinor: chargedMinor + buyerFeeMinor,
  };
}
