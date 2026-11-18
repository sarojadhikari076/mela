import {
  MAX_QUOTE_TOTAL_MINOR,
  type MenuPackageView,
  type PeakPriceView,
  type VenueAddOnView,
} from '@mela/contracts';

import { DomainError } from '#core/errors/domain-error.js';

/**
 * A booking's quote, priced from the venue's card by one pure function (doc 22, decision 677), so
 * the quote a family accepts, the payment schedule and the function sheet all read the same
 * lines. Every price on the card already has the venue's VAT inside (decision 664), so the total
 * is the all-in price and the VAT is the share of it the venue owes.
 */

const BASIS_POINTS = 10_000;
/** A raised price is rounded to a whole rupee (or pound, or dollar): a quote reads Rs 2,438, not 2,437.50. */
const MINOR_PER_WHOLE = 100;

export class HallNotLetError extends DomainError {
  readonly code = 'HALL_NOT_LET';
  readonly status = 422;
  readonly title = 'This hall has no rent for that shift, so it needs a package with the hall in';
}

export class DiscountTooLargeError extends DomainError {
  readonly code = 'DISCOUNT_TOO_LARGE';
  readonly status = 422;
  readonly title = 'A discount can’t be more than the quote';
}

export class QuoteTooLargeError extends DomainError {
  readonly code = 'QUOTE_TOO_LARGE';
  readonly status = 422;
  readonly title = 'A quote can’t total more than Rs 2 crore';
}

/** What the booking asks for, with the card's own items already found for this venue. */
export type QuoteParts = {
  /** The organisation's VAT rate, which every price on its card has inside. */
  vatRateBp: number;
  hallName: string;
  /** The hall's rent for the shift, or null where the venue doesn't let it without food. */
  rentMinor: number | null;
  /** The per-plate package, or null for the hall alone. */
  menuPackage: MenuPackageView | null;
  addOns: { addOn: VenueAddOnView; quantity: number }[];
  /** Every peak price on the card; the function decides which one applies to the day. */
  peakPrices: PeakPriceView[];
  /** The function's day: its Bikram Sambat month, and whether it is a saait day. */
  day: { bsMonth: number; isSaait: boolean };
  /** The plates asked for. A package's minimum, or a peak rule's, can raise them. */
  plates: number;
  discountMinor: number;
};

export const QUOTE_LINE_KINDS = ['HALL_RENT', 'PLATES', 'ADD_ON', 'DISCOUNT'] as const;

export type QuoteLine = {
  kind: (typeof QUOTE_LINE_KINDS)[number];
  name: string;
  quantity: number;
  unitMinor: number;
  /** Always `unitMinor × quantity`. A discount's is negative. */
  amountMinor: number;
};

export type PricedQuote = {
  lines: QuoteLine[];
  /** The plates charged for: those asked for, or the minimum when it is more. */
  plates: number;
  minimumPlates: number;
  /** Whether the package's price a plate includes the hall, so no rent line is charged. */
  hallIncluded: boolean;
  /** The one peak rule that raised the prices, or null on an ordinary day. */
  peak: { id: string; name: string; upliftBp: number } | null;
  /** The all-in price the family pays, VAT inside. */
  totalMinor: number;
  vatMinor: number;
};

/** A rule by saait applies on a saait day; a rule by month in its months. */
function matches(rule: PeakPriceView, { bsMonth, isSaait }: QuoteParts['day']): boolean {
  return rule.appliesTo === 'SAAIT_DATES' ? isSaait : rule.months.includes(bsMonth);
}

/** Dearer first, then the one with the higher minimum. */
function dearerFirst(first: PeakPriceView, second: PeakPriceView): number {
  const byUplift = second.upliftBp - first.upliftBp;

  return byUplift === 0 ? (second.minimumPlates ?? 0) - (first.minimumPlates ?? 0) : byUplift;
}

/**
 * The one rule for the day: the dearest, then the one with the higher minimum. Rules never add up,
 * so a saait day in a peak month costs what the dearer of the two says, not both.
 */
function peakFor(rules: PeakPriceView[], day: QuoteParts['day']): PeakPriceView | null {
  return rules.filter((rule) => matches(rule, day)).toSorted(dearerFirst)[0] ?? null;
}

/** A price raised by the rule, its extra rounded half up to a whole unit, so never below the price. */
function raised(priceMinor: number, upliftBp: number): number {
  const extra = Math.round((priceMinor * upliftBp) / BASIS_POINTS / MINOR_PER_WHOLE);

  return priceMinor + extra * MINOR_PER_WHOLE;
}

const line = (kind: QuoteLine['kind'], name: string, quantity: number, unitMinor: number) => ({
  kind,
  name,
  quantity,
  unitMinor,
  amountMinor: unitMinor * quantity,
});

/** The plates charged and the minimum that applied: only a package has plates to guarantee. */
function platesFor({ menuPackage, plates }: QuoteParts, peak: PeakPriceView | null) {
  if (!menuPackage) {
    return { plates, minimumPlates: 0 };
  }

  const minimumPlates = Math.max(menuPackage.minimumPlates, peak?.minimumPlates ?? 0);

  return { plates: Math.max(plates, minimumPlates), minimumPlates };
}

/** The hall's rent, the package's plates and the add-ons, before any discount. */
function chargedLines(parts: QuoteParts, plates: number, upliftBp: number): QuoteLine[] {
  const { menuPackage, rentMinor } = parts;
  const lines: QuoteLine[] = [];

  if (menuPackage?.includesHall !== true) {
    if (rentMinor === null) {
      throw new HallNotLetError();
    }

    lines.push(line('HALL_RENT', parts.hallName, 1, raised(rentMinor, upliftBp)));
  }

  if (menuPackage) {
    lines.push(
      line('PLATES', menuPackage.name, plates, raised(menuPackage.pricePerPlateMinor, upliftBp)),
    );
  }

  for (const { addOn, quantity } of parts.addOns) {
    lines.push(
      line('ADD_ON', addOn.name, addOn.per === 'PLATE' ? plates : quantity, addOn.priceMinor),
    );
  }

  return lines;
}

const sumOf = (lines: QuoteLine[]) =>
  lines.reduce((total, { amountMinor }) => total + amountMinor, 0);

/** The VAT inside an all-in total, found once on the total and rounded half up (decision 677). */
const vatInside = (totalMinor: number, vatRateBp: number) =>
  Math.round((totalMinor * vatRateBp) / (BASIS_POINTS + vatRateBp));

export function priceQuote(parts: QuoteParts): PricedQuote {
  const { discountMinor } = parts;

  if (parts.plates < 0 || discountMinor < 0) {
    // The contracts' schemas refuse these at the edge; reaching here is a bug, not a request.
    throw new RangeError('Plates and a discount are never below nothing');
  }

  const peak = peakFor(parts.peakPrices, parts.day);
  const { plates, minimumPlates } = platesFor(parts, peak);
  const lines = chargedLines(parts, plates, peak?.upliftBp ?? 0);
  const beforeDiscount = sumOf(lines);

  if (discountMinor > beforeDiscount) {
    throw new DiscountTooLargeError();
  }

  if (discountMinor > 0) {
    lines.push(line('DISCOUNT', 'Discount', 1, -discountMinor));
  }

  const totalMinor = beforeDiscount - discountMinor;

  if (totalMinor > MAX_QUOTE_TOTAL_MINOR) {
    throw new QuoteTooLargeError();
  }

  return {
    lines,
    plates,
    minimumPlates,
    hallIncluded: parts.menuPackage?.includesHall === true,
    peak: peak && { id: peak.id, name: peak.name, upliftBp: peak.upliftBp },
    totalMinor,
    vatMinor: vatInside(totalMinor, parts.vatRateBp),
  };
}
