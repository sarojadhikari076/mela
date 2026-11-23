import { z } from 'zod';

import { singleLine } from './text.js';

/**
 * A venue's halls, shifts, price card and booking terms (doc 22, P1b; decisions 672 to 675). The
 * venue is the merchant (decision 663), so every amount is in the organisation's own currency,
 * which the setup names once, and is held in minor units like every other amount in Mela.
 */

export const VENUE_NAME_MAX_LENGTH = 60;
/** More than the biggest hall in the Valley seats, and small enough to catch a typo. */
export const MAX_HALL_CAPACITY = 5_000;
export const MAX_PLATES = 5_000;
/** NPR 1 crore: no rent, plate or add-on in a palace costs more, and a typo with an extra zero does. */
export const MAX_VENUE_PRICE_MINOR = 1_000_000_000;
/**
 * NPR 2 crore: the most one quote may total. Money columns are 32-bit, which stops at about
 * Rs 2.15 crore, so a bigger quote is refused by name rather than failing as it is saved (739).
 */
export const MAX_QUOTE_TOTAL_MINOR = 2_000_000_000;
export const MAX_MENU_LINES = 40;
export const MENU_LINE_MAX_LENGTH = 120;
/** A combined hall is two halls or more, and no palace has more than a handful to join. */
export const MAX_HALL_PARTS = 8;
export const MINUTES_IN_A_DAY = 1_440;

/**
 * A shift's end as it is stored (decision 672): a time at or before the start runs past midnight,
 * so 18:00 to 01:00 ends at 1500, a day on. Forms ask two times of day, as a manager says them.
 */
export function shiftEnd(startMinute: number, endTime: number): number {
  return endTime > startMinute ? endTime : endTime + MINUTES_IN_A_DAY;
}

/** Whether a shift runs into the next day, which its row says in words. */
export const endsNextDay = (endMinute: number) => endMinute > MINUTES_IN_A_DAY;
export const BASIS_POINTS = 10_000;
export const MAX_CANCELLATION_TIERS = 6;
export const BOOKING_NOTES_MAX_LENGTH = 2_000;

/** What a `PRICE_CARD_CHANGED` audit entry says changed (decision 674). */
export const PRICE_CARD_PARTS = [
  'hall',
  'shift',
  'package',
  'addOn',
  'peakPrice',
  'terms',
] as const;

export type PriceCardPart = (typeof PRICE_CARD_PARTS)[number];

const name = singleLine(VENUE_NAME_MAX_LENGTH).min(1, 'Enter a name');
const count = (max: number) => z.int().min(0).max(max);
const amountMinor = z.int().min(0).max(MAX_VENUE_PRICE_MINOR);
const basisPoints = z.int().min(0).max(BASIS_POINTS);
const uniqueBy = <Item>(items: readonly Item[], key: (item: Item) => unknown) =>
  new Set(items.map(key)).size === items.length;

// ---- Shifts ---------------------------------------------------------------------------------

/**
 * A shift's times as minutes after midnight, in the venue's own clock. An end at or before the
 * start runs past midnight, so it is stored a day on: 18:00 to 01:00 is 1080 to 1500.
 */
export const shiftInputSchema = z
  .strictObject({
    name: singleLine(40).min(1, 'Enter a name'),
    startMinute: z
      .int()
      .min(0)
      .max(MINUTES_IN_A_DAY - 1),
    endMinute: z
      .int()
      .min(1)
      .max(2 * MINUTES_IN_A_DAY - 1),
  })
  .refine(
    ({ startMinute, endMinute }) =>
      endMinute > startMinute && endMinute - startMinute <= MINUTES_IN_A_DAY,
    { path: ['endMinute'], message: 'End within a day of the start' },
  );

export const shiftSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  startMinute: z.int(),
  endMinute: z.int(),
});

// ---- Halls ----------------------------------------------------------------------------------

/** What the hall costs on its own for a shift, food not included. No row: not let on its own. */
export const hallRentSchema = z.strictObject({ shiftId: z.uuid(), amountMinor });

/**
 * A hall, or a combined hall made of two or more others. Each part is a single hall of the same
 * venue, never another combined one, so a booking of a combined hall blocks each physical room it
 * stands on (decision 662). Its own capacity is asked for, not summed, because a hall with its
 * partition open seats differently from its parts.
 */
export const hallInputSchema = z
  .strictObject({
    name,
    seatedCapacity: count(MAX_HALL_CAPACITY),
    floatingCapacity: count(MAX_HALL_CAPACITY),
    partIds: z.array(z.uuid()).max(MAX_HALL_PARTS),
    rents: z.array(hallRentSchema).max(20),
  })
  .refine(({ partIds }) => partIds.length !== 1, {
    path: ['partIds'],
    message: 'Combine two halls or more',
  })
  .refine(({ partIds }) => uniqueBy(partIds, (id) => id), {
    path: ['partIds'],
    message: 'Choose each hall once',
  })
  .refine(({ rents }) => uniqueBy(rents, ({ shiftId }) => shiftId), {
    path: ['rents'],
    message: 'Give each shift one rent',
  });

export const hallSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  seatedCapacity: z.int(),
  floatingCapacity: z.int(),
  /** Empty for a single hall. */
  partIds: z.array(z.uuid()),
  rents: z.array(z.object({ shiftId: z.uuid(), amountMinor: z.int() })),
});

// ---- Packages and their menus ---------------------------------------------------------------

/**
 * A per-plate package, as Valley palaces sell them: a price a plate over a guaranteed minimum, with
 * the hall usually included, and the menu the kitchen cooks for it (doc 22).
 */
export const menuPackageInputSchema = z.strictObject({
  name,
  pricePerPlateMinor: amountMinor.min(1, 'Enter a price a plate'),
  minimumPlates: count(MAX_PLATES),
  includesHall: z.boolean(),
  menu: z.array(singleLine(MENU_LINE_MAX_LENGTH).min(1)).max(MAX_MENU_LINES),
});

export const menuPackageSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  pricePerPlateMinor: z.int(),
  minimumPlates: z.int(),
  includesHall: z.boolean(),
  menu: z.array(z.string()),
});

// ---- Add-ons --------------------------------------------------------------------------------

/** Priced once for the booking, such as stage decoration, or for each plate, such as a drink. */
export const ADD_ON_UNITS = ['BOOKING', 'PLATE'] as const;

export const venueAddOnInputSchema = z.strictObject({
  name,
  priceMinor: amountMinor.min(1, 'Enter a price'),
  per: z.enum(ADD_ON_UNITS),
});

export const venueAddOnSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  priceMinor: z.int(),
  per: z.enum(ADD_ON_UNITS),
});

// ---- Peak prices ----------------------------------------------------------------------------

/**
 * When prices rise (decision 673): on the year's saait dates, which staff enter (decision 665), or
 * across whole Bikram Sambat months, which is how palaces think of a season ("Mangsir and Magh").
 * Months are 1 for Baisakh to 12 for Chaitra, so the rule holds every year without being retyped.
 */
export const PEAK_PRICE_KINDS = ['SAAIT_DATES', 'MONTHS'] as const;

export const peakPriceInputSchema = z
  .strictObject({
    name,
    appliesTo: z.enum(PEAK_PRICE_KINDS),
    months: z.array(z.int().min(1).max(12)).max(12),
    /** How much more the plates and the rent cost, in basis points: 2500 is 25% more. */
    upliftBp: basisPoints.min(1, 'Enter how much more'),
    /** A higher guaranteed minimum on these dates, or null for each package's own. */
    minimumPlates: count(MAX_PLATES).nullable(),
  })
  .refine(({ appliesTo, months }) => (appliesTo === 'MONTHS') === months.length > 0, {
    path: ['months'],
    message: 'Choose the months, and only for a rule by month',
  })
  .refine(({ months }) => uniqueBy(months, (month) => month), {
    path: ['months'],
    message: 'Choose each month once',
  });

export const peakPriceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  appliesTo: z.enum(PEAK_PRICE_KINDS),
  months: z.array(z.int()),
  upliftBp: z.int(),
  minimumPlates: z.int().nullable(),
});

// ---- Booking terms --------------------------------------------------------------------------

/**
 * What a family keeps or loses if it cancels: cancelled `daysBefore` days or more before the
 * function, the venue keeps `keepBp` of the booking's total. Read from the furthest tier in.
 */
export const cancellationTierSchema = z.strictObject({
  daysBefore: z.int().min(0).max(730),
  keepBp: basisPoints,
});

export const bookingTermsInputSchema = z
  .strictObject({
    /** The advance that confirms a booking, as a share of its total. */
    advanceBp: basisPoints,
    /** The balance is due this many days before the function. */
    balanceDueDays: z.int().min(0).max(365),
    /** A tentative hold lapses after this many days without an advance. */
    holdDays: z.int().min(1).max(60),
    /** The final plate count is due this many days before the function. */
    guaranteeDays: z.int().min(0).max(60),
    cancellation: z.array(cancellationTierSchema).max(MAX_CANCELLATION_TIERS),
    /** Anything else the family should read, in the venue's own words. */
    notes: z.string().trim().max(BOOKING_NOTES_MAX_LENGTH),
  })
  .refine(({ cancellation }) => uniqueBy(cancellation, ({ daysBefore }) => daysBefore), {
    path: ['cancellation'],
    message: 'Give each number of days one rule',
  })
  .refine(({ cancellation }) => keepsMoreCloserIn(cancellation), {
    path: ['cancellation'],
    message: 'Keep more, not less, the closer a cancellation is to the date',
  });

/** Sorted from the furthest out, the share kept never falls as the date comes closer. */
export function keepsMoreCloserIn(tiers: readonly { daysBefore: number; keepBp: number }[]) {
  const ordered = [...tiers].sort((first, second) => second.daysBefore - first.daysBefore);

  return ordered.every(
    (tier, index) => index === 0 || tier.keepBp >= (ordered[index - 1]?.keepBp ?? 0),
  );
}

export const bookingTermsSchema = z.object({
  advanceBp: z.int(),
  balanceDueDays: z.int(),
  holdDays: z.int(),
  guaranteeDays: z.int(),
  cancellation: z.array(z.object({ daysBefore: z.int(), keepBp: z.int() })),
  notes: z.string(),
});

// ---- The whole setup ------------------------------------------------------------------------

/** Everything the venue page shows, in one read. Archived halls and items are left out. */
export const venueSetupSchema = z.object({
  currency: z.string(),
  halls: z.array(hallSchema),
  shifts: z.array(shiftSchema),
  packages: z.array(menuPackageSchema),
  addOns: z.array(venueAddOnSchema),
  peakPrices: z.array(peakPriceSchema),
  /** Null until the venue saves its terms. */
  terms: bookingTermsSchema.nullable(),
});

export type ShiftInput = z.infer<typeof shiftInputSchema>;
export type ShiftView = z.infer<typeof shiftSchema>;
export type HallInput = z.infer<typeof hallInputSchema>;
export type HallView = z.infer<typeof hallSchema>;
export type MenuPackageInput = z.infer<typeof menuPackageInputSchema>;
export type MenuPackageView = z.infer<typeof menuPackageSchema>;
export type VenueAddOnInput = z.infer<typeof venueAddOnInputSchema>;
export type VenueAddOnView = z.infer<typeof venueAddOnSchema>;
export type PeakPriceInput = z.infer<typeof peakPriceInputSchema>;
export type PeakPriceView = z.infer<typeof peakPriceSchema>;
export type BookingTermsInput = z.infer<typeof bookingTermsInputSchema>;
export type BookingTerms = z.infer<typeof bookingTermsSchema>;
export type VenueSetup = z.infer<typeof venueSetupSchema>;
