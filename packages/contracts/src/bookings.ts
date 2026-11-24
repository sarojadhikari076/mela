import { z } from 'zod';

import { orNull } from './nullable.js';
import { pageQuerySchema, pageSchema, searchTextSchema } from './pagination.js';
import { phoneSchema, SMS_COUNTRY_CODES } from './phone.js';
import { SAAIT_KINDS } from './saait.js';
import { singleLine } from './text.js';
import { bookingTermsSchema, MAX_PLATES, MAX_VENUE_PRICE_MINOR } from './venues.js';

/**
 * A venue's bookings (doc 22, P1d; decisions 690 onwards): enquiries logged from a call or chat,
 * tentative holds that lapse on their own, the waitlist on a taken slot, visit and tasting
 * appointments, and the calendar of halls by date and shift. A slot is a hall, a calendar date in
 * the venue's own clock and a shift; the database refuses two bookings that would stand in one
 * physical hall at once (`hall_block`).
 */

/**
 * ENQUIRY → HELD → CONFIRMED → COMPLETED, or CANCELLED from any but COMPLETED. A hold that lapses
 * goes back to ENQUIRY, so the family's details stay and the hall is free (decision 692).
 */
export const BOOKING_STATUSES = ['ENQUIRY', 'HELD', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** How the family reached the venue, which is how a manager remembers them. */
export const BOOKING_SOURCES = ['CALL', 'CHAT', 'WALK_IN', 'OTHER'] as const;

/** What the function is. Wedding first: it is most of a palace's year. */
export const BOOKING_OCCASIONS = [
  'WEDDING',
  'RECEPTION',
  'BRATABANDHA',
  'PASNI',
  'BIRTHDAY',
  'CORPORATE',
  'OTHER',
] as const;

export const APPOINTMENT_KINDS = ['VISIT', 'TASTING'] as const;

export const FAMILY_NAME_MAX_LENGTH = 80;
export const BOOKING_NOTE_MAX_LENGTH = 1_000;
export const CANCEL_REASON_MAX_LENGTH = 300;

/** A calendar day, `YYYY-MM-DD`, with no time or zone: the day of the function in the venue's clock. */
export const calendarDateSchema = z.iso.date();

/** A hall for a shift on a day. */
export const slotSchema = z.strictObject({
  hallId: z.uuid(),
  shiftId: z.uuid(),
  date: calendarDateSchema,
});

const familyFields = {
  familyName: singleLine(FAMILY_NAME_MAX_LENGTH).min(1, 'Enter the family’s name'),
  /** Blank when they haven't given one yet. A number is checked to be a mobile Mela can text. */
  phone: z.union([z.literal(''), phoneSchema]),
  country: z.enum(SMS_COUNTRY_CODES),
  occasion: z.enum(BOOKING_OCCASIONS),
  /** Roughly how many guests, which the quote will turn into plates. */
  guests: z.int().min(1).max(MAX_PLATES).nullable(),
  notes: z.string().trim().max(BOOKING_NOTE_MAX_LENGTH),
};

/**
 * An enquiry, as a manager logs it from a call or chat. With a slot it can hold the hall at once,
 * or join the waitlist on a slot someone else has; without one it is only an enquiry.
 */
export const enquiryInputSchema = z
  .strictObject({
    ...familyFields,
    source: z.enum(BOOKING_SOURCES),
    slot: slotSchema.nullable(),
    then: z.enum(['NOTHING', 'HOLD', 'WAITLIST']),
  })
  .refine(({ slot, then }) => then === 'NOTHING' || slot !== null, {
    path: ['slot'],
    message: 'Choose a hall, date and shift',
  });

/** The family's details, changed while the booking is still to come. */
export const bookingDetailsInputSchema = z.strictObject(familyFields);

export const cancelBookingInputSchema = z.strictObject({
  reason: z.string().trim().max(CANCEL_REASON_MAX_LENGTH),
});

export const appointmentInputSchema = z.strictObject({
  kind: z.enum(APPOINTMENT_KINDS),
  at: z.iso.datetime({ offset: true }),
  note: z.string().trim().max(BOOKING_NOTE_MAX_LENGTH),
});

export const appointmentSchema = z.object({
  id: z.uuid(),
  kind: z.enum(APPOINTMENT_KINDS),
  at: z.iso.datetime({ offset: true }),
  note: z.string(),
  doneAt: z.iso.datetime({ offset: true }).nullable(),
});

export const waitlistEntrySchema = z.object({
  id: z.uuid(),
  bookingId: z.uuid(),
  familyName: z.string(),
  phone: orNull(z.string()),
  hallId: z.uuid(),
  shiftId: z.uuid(),
  date: calendarDateSchema,
  /** When the slot came free and the family was due to hear, or null while it is still taken. */
  freedAt: z.iso.datetime({ offset: true }).nullable(),
  createdAt: z.iso.datetime({ offset: true }),
});

// ---- The quote (P1e) -------------------------------------------------------------------------

export const QUOTE_LINE_KINDS = ['HALL_RENT', 'PLATES', 'ADD_ON', 'DISCOUNT'] as const;
export const MAX_QUOTE_ADD_ONS = 20;
export const MAX_ADD_ON_QUANTITY = 50;

const isoDateTime = z.iso.datetime({ offset: true });

/**
 * What the manager prices for the family (doc 22, P1e; decision 677): a package and its plates,
 * or the hall alone, add-ons, and a discount agreed on the phone. The hall, shift and day are the
 * booking's own; the server finds every price, the day's peak rule and the VAT inside.
 */
export const quoteInputSchema = z
  .strictObject({
    packageId: z.uuid().nullable(),
    plates: z.int().min(0).max(MAX_PLATES),
    addOns: z
      .array(z.strictObject({ id: z.uuid(), quantity: z.int().min(1).max(MAX_ADD_ON_QUANTITY) }))
      .max(MAX_QUOTE_ADD_ONS),
    discountMinor: z.int().min(0).max(MAX_VENUE_PRICE_MINOR),
  })
  .refine(({ addOns }) => new Set(addOns.map(({ id }) => id)).size === addOns.length, {
    path: ['addOns'],
    message: 'Choose each add-on once',
  });

export const quoteLineSchema = z.object({
  kind: z.enum(QUOTE_LINE_KINDS),
  name: z.string(),
  quantity: z.int(),
  unitMinor: z.int(),
  /** `unitMinor × quantity`; a discount's is negative. */
  amountMinor: z.int(),
});

/** A priced quote: its lines, the all-in total with the VAT inside it, and the advance. */
export const pricedQuoteSchema = z.object({
  lines: z.array(quoteLineSchema),
  plates: z.int(),
  minimumPlates: z.int(),
  hallIncluded: z.boolean(),
  /** The peak rule that raised the prices, or null on an ordinary day. */
  peakName: orNull(z.string()),
  totalMinor: z.int(),
  vatMinor: z.int(),
  vatRateBp: z.int(),
  /** The advance the terms ask for, which confirms the booking once it is paid. */
  advanceMinor: z.int(),
  currency: z.string(),
});

/** A quote as the dashboard shows it, with the link the family opens. */
export const quoteSchema = pricedQuoteSchema.extend({
  id: z.uuid(),
  input: quoteInputSchema,
  createdAt: isoDateTime,
  /** When the link was last texted to the family, or null when it was only shared by hand. */
  textedAt: isoDateTime.nullable(),
  acceptedAt: isoDateTime.nullable(),
  /** Recorded by the venue's staff for a family who agreed in person, rather than by their code. */
  acceptedInPerson: z.boolean(),
  /** The storefront path the family opens, in Nepali: `/ne/q/<id>#<token>`. */
  link: z.string(),
});

/** What the family sees on the link: the venue, the slot, the quote and the terms it holds to. */
export const publicQuoteSchema = pricedQuoteSchema.extend({
  id: z.uuid(),
  venueName: z.string(),
  familyName: z.string(),
  occasion: z.enum(BOOKING_OCCASIONS),
  hallName: z.string(),
  shiftName: z.string(),
  startMinute: z.int(),
  endMinute: z.int(),
  date: calendarDateSchema,
  terms: bookingTermsSchema,
  /** OPEN to accept; ACCEPTED once done; REPLACED by a newer quote; CLOSED when the booking ended. */
  status: z.enum(['OPEN', 'ACCEPTED', 'REPLACED', 'CLOSED']),
  acceptedAt: isoDateTime.nullable(),
  /** The last digits of the number the code goes to, or null when the venue has none. */
  phoneEnding: orNull(z.string()),
});

export const quoteCodeSchema = z.strictObject({
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code we sent'),
});

export type QuoteInput = z.infer<typeof quoteInputSchema>;
export type QuoteLineView = z.infer<typeof quoteLineSchema>;
export type QuoteView = z.infer<typeof quoteSchema>;
export type PublicQuote = z.infer<typeof publicQuoteSchema>;
export type QuoteCode = z.infer<typeof quoteCodeSchema>;

const bookingFields = {
  id: z.uuid(),
  status: z.enum(BOOKING_STATUSES),
  familyName: z.string(),
  /** E.164, such as `+9779812345678`, or null. */
  phone: orNull(z.string()),
  occasion: z.enum(BOOKING_OCCASIONS),
  source: z.enum(BOOKING_SOURCES),
  guests: z.int().nullable(),
  /** Null for an enquiry with no slot yet. */
  slot: slotSchema.nullable(),
  heldUntil: z.iso.datetime({ offset: true }).nullable(),
  /** When a hold last lapsed on its own, so an enquiry can say "your hold lapsed". */
  lapsedAt: z.iso.datetime({ offset: true }).nullable(),
  /**
   * The currency every amount on the booking is in, which a past booking keeps when the venue's
   * changes (decision 1079).
   */
  currency: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
};

export const bookingSummarySchema = z.object(bookingFields);

export const bookingSchema = z.object({
  ...bookingFields,
  notes: z.string(),
  cancelledAt: z.iso.datetime({ offset: true }).nullable(),
  cancelReason: orNull(z.string()),
  appointments: z.array(appointmentSchema),
  /** The slots this family waits on. */
  waitlist: z.array(waitlistEntrySchema),
  /** The current quote: the open one, or the one the family accepted. Null before the first. */
  quote: quoteSchema.nullable(),
  /** The accepted total and advance, copied with the quote (P1e). Null until accepted. */
  totalMinor: z.int().nullable(),
  advanceMinor: z.int().nullable(),
  phoneVerifiedAt: z.iso.datetime({ offset: true }).nullable(),
  /**
   * What a cancellation by the agreed terms kept and refunded of the money seen, and the share
   * never paid (P1g). A record: the venue pays any refund itself. Null for any other booking.
   */
  cancellation: z.lazy(() => cancellationSettlementSchema).nullable(),
});

/**
 * What cancelling a booking the family agreed keeps and refunds of the money seen by its agreed
 * terms, and what was never paid: recorded on the booking once cancelled, and shown before, so
 * staff see the figures they are agreeing to (decision 1063).
 */
export const cancellationSettlementSchema = z.object({
  keepBp: z.int(),
  keptMinor: z.int(),
  refundMinor: z.int(),
  unpaidMinor: z.int(),
});

/** Cancelling now, before it's done: null for a booking with no agreed terms to settle by. */
export const cancellationPreviewSchema = z.object({
  settlement: cancellationSettlementSchema.nullable(),
});

export type CancellationPreview = z.infer<typeof cancellationPreviewSchema>;

/** A new plate count, the family's final guarantee (P1g). */
export const guaranteeInputSchema = z.strictObject({ plates: z.int().min(1).max(MAX_PLATES) });

export type GuaranteeInput = z.infer<typeof guaranteeInputSchema>;

/** By when the family first got in touch, or by the function's day, soonest first. */
export const BOOKING_SORTS = ['newest', 'date'] as const;

/**
 * The bookings list (decision 822): searched by the family's name or any run of their number's
 * digits, every word matching, cut to one state or one hall, and paged. Left out, the sort is the
 * function's day for held and confirmed bookings, which are worked through in date order, and the
 * newest for the rest.
 */
export const bookingListQuerySchema = pageQuerySchema.extend({
  q: searchTextSchema,
  status: z.enum(BOOKING_STATUSES).optional(),
  hallId: z.uuid().optional(),
  sort: z.enum(BOOKING_SORTS).optional(),
});

export const bookingRowSchema = bookingSummarySchema.extend({
  /** The total the family agreed, or null before they have. */
  totalMinor: z.int().nullable(),
  /** The agreed total less the money a cashier has seen; null before agreement or once cancelled. */
  dueMinor: z.int().nullable(),
});

/** How many bookings each state holds, with the search and hall applied: the tabs' counts. */
export const bookingCountsSchema = z.object({
  ALL: z.int(),
  ENQUIRY: z.int(),
  HELD: z.int(),
  CONFIRMED: z.int(),
  COMPLETED: z.int(),
  CANCELLED: z.int(),
}) satisfies z.ZodType<Record<BookingStatus | 'ALL', number>>;

export const bookingListSchema = pageSchema(bookingRowSchema).extend({
  counts: bookingCountsSchema,
  /** The venue's currency, which every amount on the page is in. */
  currency: z.string(),
});

// ---- The calendar ---------------------------------------------------------------------------

export const calendarQuerySchema = z.strictObject({
  /** BS 2000 to 2089: the converter's table ends inside 2090, so a whole year stops there. */
  year: z.coerce.number().int().min(2000).max(2089),
  month: z.coerce.number().int().min(1).max(12),
});

/** What a slot is to a manager: free, taken by a booking, or taken because a hall it shares is. */
export const SLOT_STATES = ['FREE', 'HELD', 'CONFIRMED', 'COMPLETED', 'BLOCKED'] as const;

export type SlotState = (typeof SLOT_STATES)[number];

export const calendarSlotSchema = z.object({
  hallId: z.uuid(),
  shiftId: z.uuid(),
  state: z.enum(SLOT_STATES),
  /** The booking in this hall for this shift, or the one in a hall it shares when BLOCKED. */
  bookingId: z.uuid().nullable(),
  familyName: orNull(z.string()),
  heldUntil: z.iso.datetime({ offset: true }).nullable(),
  /** Families waiting on this slot, not yet told it is free. */
  waiting: z.int(),
});

export const calendarDaySchema = z.object({
  date: calendarDateSchema,
  /** The day of the BS month, 1 to 32. */
  day: z.int(),
  /** The kinds of saait that fall on it, empty for none. */
  saait: z.array(z.enum(SAAIT_KINDS)),
  slots: z.array(calendarSlotSchema),
});

export const calendarSchema = z.object({
  year: z.int(),
  month: z.int(),
  /** Today in the venue's clock, so the page can open on it. */
  today: calendarDateSchema,
  halls: z.array(z.object({ id: z.uuid(), name: z.string(), partIds: z.array(z.uuid()) })),
  shifts: z.array(
    z.object({ id: z.uuid(), name: z.string(), startMinute: z.int(), endMinute: z.int() }),
  ),
  days: z.array(calendarDaySchema),
  /** Whether saait dates are known for this year: an empty list then means none, not unknown. */
  saaitKnown: z.boolean(),
});

export type Slot = z.infer<typeof slotSchema>;
export type EnquiryInput = z.infer<typeof enquiryInputSchema>;
export type BookingDetailsInput = z.infer<typeof bookingDetailsInputSchema>;
export type CancelBookingInput = z.infer<typeof cancelBookingInputSchema>;
export type AppointmentInput = z.infer<typeof appointmentInputSchema>;
export type AppointmentView = z.infer<typeof appointmentSchema>;
export type WaitlistEntryView = z.infer<typeof waitlistEntrySchema>;
export type BookingSummary = z.infer<typeof bookingSummarySchema>;
export type BookingView = z.infer<typeof bookingSchema>;
export type BookingListQuery = z.infer<typeof bookingListQuerySchema>;
export type BookingList = z.infer<typeof bookingListSchema>;
export type BookingRow = z.infer<typeof bookingRowSchema>;
export type BookingCounts = z.infer<typeof bookingCountsSchema>;
export type BookingSort = (typeof BOOKING_SORTS)[number];
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;
export type CalendarSlot = z.infer<typeof calendarSlotSchema>;
export type CalendarDay = z.infer<typeof calendarDaySchema>;
export type Calendar = z.infer<typeof calendarSchema>;
export type BookingSource = (typeof BOOKING_SOURCES)[number];
export type BookingOccasion = (typeof BOOKING_OCCASIONS)[number];
export type AppointmentKind = (typeof APPOINTMENT_KINDS)[number];
