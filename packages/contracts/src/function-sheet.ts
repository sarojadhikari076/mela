import { z } from 'zod';

import { BOOKING_OCCASIONS, BOOKING_STATUSES, calendarDateSchema } from './bookings.js';
import { moneySchema } from './catalog.js';
import { LANGUAGES } from './languages.js';
import { orNull } from './nullable.js';

/**
 * The function sheet (doc 22, P1h; decision 680): what the kitchen, the decorators and the floor
 * work from on the day. The hall, the shift and its times, the family, the plates guaranteed, the
 * package's menu, the add-ons and the notes. Read by everyone who works a function; the family's
 * number only by the venue's own roles, and what the family still owes only by those who read
 * money. The printed copy, for the kitchen, never carries money.
 */
export const functionSheetSchema = z.object({
  bookingId: z.uuid(),
  status: z.enum(BOOKING_STATUSES),
  venueName: z.string(),
  familyName: z.string(),
  /** E.164, for the venue's own roles; null for door staff, and when the family gave none. */
  familyPhone: orNull(z.string()),
  occasion: z.enum(BOOKING_OCCASIONS),
  hallName: z.string(),
  shiftName: z.string(),
  /** Minutes from the day's midnight, in the venue's clock; past 1440 runs into the next day. */
  startMinute: z.int(),
  endMinute: z.int(),
  date: calendarDateSchema,
  /** The plates guaranteed: the agreed quote's, else the guests the family expects, else null. */
  plates: z.int().nullable(),
  /** The agreed package and the menu the kitchen cooks, or null for the hall alone or no quote. */
  package: z.object({ name: z.string(), menu: z.array(z.string()) }).nullable(),
  /** Whether the agreed package includes the hall; true with no quote, as nothing says otherwise. */
  hallIncluded: z.boolean(),
  /** The agreed add-ons, with how many: a per-plate add-on counts the plates. */
  addOns: z.array(z.object({ name: z.string(), quantity: z.int() })),
  notes: z.string(),
  /** What the family still owes on its schedule, for those who read money; null otherwise. */
  balanceDue: moneySchema.nullable(),
});

/**
 * Every function on a day, or on a run of days, by day, then shift, then hall: the order the floor
 * works them. A run of days is a list to plan from, so it reads no money (decision 826).
 */
export const functionSheetDaySchema = z.object({
  date: calendarDateSchema,
  /** The last day read: `date` itself for one day. */
  to: calendarDateSchema,
  sheets: z.array(functionSheetSchema),
});

/** The longest run of days one read covers: a BS month has at most 32. */
export const MAX_FUNCTION_DAYS = 32;

const DAY_MS = 86_400_000;

const daysBetween = (from: string, to: string) =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;

export const functionSheetDayQuerySchema = z
  .strictObject({
    /** The day, `YYYY-MM-DD`; today in the venue's clock when left out. */
    date: calendarDateSchema.optional(),
    /** The last day of a run from `date`, which then has to be given. */
    to: calendarDateSchema.optional(),
  })
  .refine(
    ({ date, to }) =>
      to === undefined ||
      (date !== undefined &&
        daysBetween(date, to) >= 0 &&
        daysBetween(date, to) < MAX_FUNCTION_DAYS),
    { path: ['to'], message: 'Choose a run of up to 32 days from the first' },
  );

export const functionSheetPdfQuerySchema = z.strictObject({
  language: z.enum(LANGUAGES).default('ne'),
});

export type FunctionSheet = z.infer<typeof functionSheetSchema>;
export type FunctionSheetDay = z.infer<typeof functionSheetDaySchema>;
