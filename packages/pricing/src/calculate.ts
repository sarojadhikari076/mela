/**
 * The calculation in docs/07-critical-flows.md. Raise this when a change would produce a
 * different result, because each order stores the version that priced it.
 */
export const PRICING_VERSION = 1;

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

export interface PriceLine {
  readonly unitPriceMinor: number;
  readonly quantity: number;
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
  readonly buyerFeeMinor: number;
  readonly platformFeeMinor: number;
}

export interface PriceResult {
  readonly pricingVersion: number;
  readonly currency: string;
  readonly feeMode: FeeMode;
  readonly lines: readonly PricedLine[];
  readonly subtotalMinor: number;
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

    const { unitPriceMinor, quantity } = line;
    const fee = feeForMode(unitPriceMinor, feeMode, feeSchedule);

    return {
      unitPriceMinor,
      quantity,
      subtotalMinor: unitPriceMinor * quantity,
      platformFeeMinor: fee * quantity,
      buyerFeeMinor: feeMode === 'PASS_ON' ? fee * quantity : 0,
    };
  });

  const sum = (pick: (line: PricedLine) => number) =>
    priced.reduce((total, line) => total + pick(line), 0);

  const subtotalMinor = sum((line) => line.subtotalMinor);
  const buyerFeeMinor = sum((line) => line.buyerFeeMinor);

  return {
    pricingVersion: PRICING_VERSION,
    currency,
    feeMode,
    lines: priced,
    subtotalMinor,
    buyerFeeMinor,
    platformFeeMinor: sum((line) => line.platformFeeMinor),
    // Prices include VAT, so this is the portion inside them, for reporting.
    vatMinor: divideRounded(subtotalMinor * vatRateBp, BASIS_POINTS + vatRateBp),
    totalMinor: subtotalMinor + buyerFeeMinor,
  };
}
