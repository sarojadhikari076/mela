import { z } from 'zod';

import { bookingSummarySchema, calendarDateSchema, waitlistEntrySchema } from './bookings.js';
import { moneySchema } from './catalog.js';

/**
 * A venue's home, the forward book (doc 22, P1h; decision 679): this week's functions, holds about
 * to lapse, enquiries with no hold, families waiting, and how much of this month's and next
 * month's saait is sold. The number an owner with a bank loan watches, read in one request.
 */

/** A hold lapsing within this many hours is about to lapse: two days to call the family. */
export const LAPSING_WITHIN_HOURS = 48;
/** The days the week's functions cover, today included. */
export const FORWARD_BOOK_DAYS = 7;
/** How many of a list the home shows; the count says how many more the list has. */
export const FORWARD_BOOK_LIST_LIMIT = 5;

/**
 * What a saait day's hall and shift came to. `sold` is confirmed or completed and `held` a hold of
 * its own; `taken` is blocked by a booking of a hall it shares; `free` is free on a day still to
 * come, and `passed` free on a day already gone. Each slot is one of the five.
 */
export const saaitTallySchema = z.object({
  sold: z.int().min(0),
  held: z.int().min(0),
  taken: z.int().min(0),
  free: z.int().min(0),
  passed: z.int().min(0),
});

export const saaitMonthSchema = z.object({
  year: z.int(),
  month: z.int().min(1).max(12),
  /** Whether staff have entered this BS year's saait dates (decision 676). */
  known: z.boolean(),
  /** The month's saait days, of any kind. */
  days: z.array(calendarDateSchema),
  /** Every hall and shift on every saait day. */
  total: saaitTallySchema,
  /** The same, by hall and shift. */
  slots: z.array(saaitTallySchema.extend({ hallId: z.uuid(), shiftId: z.uuid() })),
});

/**
 * From P1f's payments: money a cashier has seen on bookings still to come, and the unpaid part of
 * instalments falling due from today to the week's end.
 */
export const forwardBookMoneySchema = z.object({
  heldAdvances: moneySchema,
  dueThisWeek: moneySchema,
});

const listOf = <Item extends z.ZodType>(item: Item) =>
  z.object({ count: z.int().min(0), items: z.array(item) });

export const forwardBookSchema = z.object({
  today: calendarDateSchema,
  /** The last day of the week's functions, today plus six. */
  weekEnd: calendarDateSchema,
  halls: z.array(z.object({ id: z.uuid(), name: z.string() })),
  shifts: z.array(z.object({ id: z.uuid(), name: z.string() })),
  /** Held and confirmed bookings from today to `weekEnd`, by day, then shift, then hall. */
  functions: z.array(bookingSummarySchema),
  /** Holds lapsing within `LAPSING_WITHIN_HOURS`, soonest first. */
  lapsing: listOf(bookingSummarySchema),
  /** Enquiries holding nothing, newest first. */
  enquiries: listOf(bookingSummarySchema),
  /** Families waiting on a slot from today on, the ones whose slot has freed first. */
  waitlist: listOf(waitlistEntrySchema),
  /** This BS month and the next. */
  saait: z.array(saaitMonthSchema),
  money: forwardBookMoneySchema,
});

export type SaaitTally = z.infer<typeof saaitTallySchema>;

/** Every slot a tally counts, of any kind. */
export const slotsIn = ({ sold, held, taken, free, passed }: SaaitTally): number =>
  sold + held + taken + free + passed;
export type SaaitMonth = z.infer<typeof saaitMonthSchema>;
export type ForwardBookMoney = z.infer<typeof forwardBookMoneySchema>;
export type ForwardBook = z.infer<typeof forwardBookSchema>;
