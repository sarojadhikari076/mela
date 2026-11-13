/**
 * The calculation in docs/07-critical-flows.md. Raise this when a change would produce a
 * different result, because each order stores the version that priced it.
 */
export const PRICING_VERSION = 3;

const BASIS_POINTS = 10_000;

export type FeeMode = 'ABSORB' | 'PASS_ON';

export type FeeSchedule = {
  /** A percentage of the ticket price, in basis points. 150 is 1.5%. */
  readonly percentBp: number;
  readonly fixedMinor: number;
  /** The most one ticket can be charged. */
  readonly capMinor: number;
};

/**
 * Mela's fee in each currency it sells in (decision 432), all hypotheses from doc 01. GBP is the
 * Standard plan, 1.5% + 35p capped at £5; AUD is the same plan in dollars. NPR is the Nepal plan,
 * 5% with no fixed part, capped at NPR 1,000, which is to carry the wallet's cost once Mela collects
 * the money (decision 427). A schedule is per currency because 35 minor units and a cap of 500 mean
 * pence and pounds, not paisa and rupees.
 */
export const FEE_SCHEDULES = {
  GBP: { percentBp: 150, fixedMinor: 35, capMinor: 500 },
  AUD: { percentBp: 150, fixedMinor: 65, capMinor: 1_000 },
  NPR: { percentBp: 500, fixedMinor: 0, capMinor: 100_000 },
  // Decision 573: AUD's shape in each, the fixed part near what a card costs there. Staff set
  // their own per currency in the console's settings (decision 490), which these only start.
  USD: { percentBp: 150, fixedMinor: 49, capMinor: 700 },
  CAD: { percentBp: 150, fixedMinor: 59, capMinor: 900 },
  EUR: { percentBp: 150, fixedMinor: 39, capMinor: 600 },
  NZD: { percentBp: 150, fixedMinor: 69, capMinor: 1_000 },
} as const satisfies Readonly<Record<string, FeeSchedule>>;

/** The UK's Standard plan, which the marketing pages quote. */
export const STANDARD_FEE_SCHEDULE: FeeSchedule = FEE_SCHEDULES.GBP;

const SCHEDULES: ReadonlyMap<string, FeeSchedule> = new Map(Object.entries(FEE_SCHEDULES));

/** An event's fee is its currency's. A currency without one is a bug, so it throws. */
export function feeScheduleFor(currency: string): FeeSchedule {
  const schedule = SCHEDULES.get(currency);

  if (schedule === undefined) {
    throw new RangeError(`No fee schedule for "${currency}"`);
  }

  return schedule;
}

/** Comes off each ticket, so every ticket stays a whole amount, with its own fee and refund. */
export type Discount =
  | { readonly type: 'PERCENT'; readonly percentBp: number }
  | { readonly type: 'FIXED'; readonly amountMinor: number };

export type PriceLine = {
  readonly unitPriceMinor: number;
  readonly quantity: number;
  readonly discount?: Discount;
};

/**
 * A paid channel the buyer chose to get their tickets on, and its fee in the event's currency.
 * The caller resolves the fee, at home or abroad, from the checkout it was opened on, because
 * staff can change SMS prices and a buyer pays the one they were shown (decision 495).
 */
export type MessageChoice = {
  readonly channel: string;
  readonly feeMinor: number;
};

export type PriceInput = {
  readonly lines: readonly PriceLine[];
  readonly currency: string;
  readonly feeMode: FeeMode;
  readonly feeSchedule: FeeSchedule;
  readonly vatRateBp: number;
  /** Absent or null for email alone. */
  readonly message?: MessageChoice | null;
};

export type PricedLine = {
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly buyerFeeMinor: number;
  readonly platformFeeMinor: number;
} & PriceLine;

export type PriceResult = {
  readonly pricingVersion: number;
  readonly currency: string;
  readonly feeMode: FeeMode;
  readonly lines: readonly PricedLine[];
  readonly subtotalMinor: number;
  readonly discountMinor: number;
  readonly buyerFeeMinor: number;
  /** What the buyer pays for a paid channel. Part of `platformFeeMinor` and `totalMinor`. */
  readonly messageFeeMinor: number;
  /** Everything Mela keeps: each line's fee, and the message fee. */
  readonly platformFeeMinor: number;
  readonly vatMinor: number;
  readonly totalMinor: number;
};

export type TicketQuote = {
  readonly buyerPaysMinor: number;
  readonly organiserReceivesMinor: number;
};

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
  message,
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
  const messageFeeMinor = messageFeeOf(message, chargedMinor + buyerFeeMinor);

  return {
    pricingVersion: PRICING_VERSION,
    currency,
    feeMode,
    lines: priced,
    subtotalMinor,
    discountMinor,
    buyerFeeMinor,
    messageFeeMinor,
    // Mela's, so a payment's application fee, a payout and a refund with fees all carry it.
    platformFeeMinor: sum((line) => line.platformFeeMinor) + messageFeeMinor,
    // Prices include VAT, so this is the portion inside them, for reporting.
    vatMinor: divideRounded(chargedMinor * vatRateBp, BASIS_POINTS + vatRateBp),
    totalMinor: chargedMinor + buyerFeeMinor + messageFeeMinor,
  };
}

/**
 * Nothing on a free order: there is no payment to add it to, and no card or wallet takes one as
 * small as a text (decision 453).
 */
function messageFeeOf(message: MessageChoice | null | undefined, payableMinor: number): number {
  if (!message || payableMinor === 0) {
    return 0;
  }

  if (!Number.isSafeInteger(message.feeMinor) || message.feeMinor < 0) {
    throw new RangeError(`A ${message.channel} fee must be a whole, positive amount`);
  }

  return message.feeMinor;
}
