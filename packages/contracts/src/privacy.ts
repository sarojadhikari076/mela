import { z } from 'zod';

import { ISSUE_KINDS, ISSUE_STATUSES } from './issues.js';
import { LANGUAGES } from './languages.js';
import { orNull } from './nullable.js';
import { ORDER_STATUSES } from './order-status.js';
import { byContact, lookupCodeSchema } from './ticket-lookup.js';

/**
 * What the code being asked for is for. They are separate codes, hashed separately, so a code
 * emailed to download a copy can never erase anything: the same reasoning as decision 315, where
 * a Find-my-tickets code cannot open the export, applied to the far more destructive half.
 */
export const BUYER_DATA_PURPOSES = ['access', 'erasure'] as const;

export const requestBuyerDataSchema = byContact({
  /** Defaulted, so a caller that only knows about the export still asks for the right code. */
  purpose: z.enum(BUYER_DATA_PURPOSES).default('access'),
  /** The page's, so the code arrives in the language it will be typed into (decision 441). */
  language: z.enum(LANGUAGES).optional(),
});

export const verifyBuyerDataSchema = byContact({ code: lookupCodeSchema });

const exportedAnswerSchema = z.object({
  question: z.string(),
  answer: z.string(),
  /** Health, access or dietary information, which doc 09 treats as special category data. */
  isSensitive: z.boolean(),
});

const exportedTicketSchema = z.object({
  name: z.string(),
  attendeeName: z.string(),
  attendeeEmail: z.string(),
  status: z.string(),
});

const exportedItemSchema = z.object({
  name: z.string(),
  quantity: z.number().int(),
  unitPriceMinor: z.number().int(),
  /** What was answered per attendee, as it was given at checkout. */
  attendees: z.array(z.record(z.string(), z.unknown())),
});

const exportedOrderSchema = z.object({
  code: z.string(),
  status: z.enum(ORDER_STATUSES),
  /** Every order has one: `paid_at` is not nullable. */
  placedAt: z.iso.datetime(),
  eventName: z.string(),
  organizationName: z.string(),
  currency: z.string(),
  totalMinor: z.number().int(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  phone: z.string(),
  items: z.array(exportedItemSchema),
  answers: z.array(exportedAnswerSchema),
  tickets: z.array(exportedTicketSchema),
});

/** A report as My data's download lists it: the reporter's words and the team's public replies. */
export const exportedReportSchema = z.object({
  reference: z.string(),
  kind: z.enum(ISSUE_KINDS),
  status: z.enum(ISSUE_STATUSES),
  createdAt: z.iso.datetime(),
  eventName: z.string(),
  reporterName: z.string(),
  reporterEmail: z.string(),
  reporterPhone: z.string(),
  /** The reporter's own words, which are as much their data as their address is. */
  summary: z.string(),
  details: z.string(),
  item: z.string(),
  location: z.string(),
  happenedWhen: z.string(),
  /** Only what the reporter was shown: an organiser's internal notes are not theirs. */
  messages: z.array(
    z.object({ authorName: z.string(), body: z.string(), createdAt: z.iso.datetime() }),
  ),
});

/** A complaint the person made to Mela itself, with Mela's replies (decision 805). */
const exportedComplaintSchema = z.object({
  reference: z.string(),
  category: z.string(),
  status: z.string(),
  createdAt: z.iso.datetime(),
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  orderCode: orNull(z.string()),
  message: z.string(),
  replies: z.array(
    z.object({ authorName: z.string(), body: z.string(), createdAt: z.iso.datetime() }),
  ),
});

/**
 * A palace family's booking (decision 801): the venue, the function, and the money they paid,
 * which the venue holds as the controller and Mela as its processor.
 */
const exportedBookingSchema = z.object({
  venueName: z.string(),
  familyName: z.string(),
  phone: orNull(z.string()),
  occasion: z.string(),
  status: z.string(),
  /** The function's day, `YYYY-MM-DD`, or null for an enquiry with no date yet. */
  date: orNull(z.string()),
  guests: orNull(z.number().int()),
  notes: z.string(),
  createdAt: z.iso.datetime(),
  payments: z.array(
    z.object({
      payer: z.string(),
      amountMinor: z.number().int(),
      currency: z.string(),
      method: z.string(),
      receivedAt: orNull(z.iso.datetime()),
    }),
  ),
  /**
   * The sagun ledger kept at this function (decision 957): who gave, how much and how, the
   * family's own record, which the venue never sees. Struck entries too, marked.
   */
  gifts: z.array(
    z.object({
      giver: z.string(),
      method: z.string(),
      amountMinor: orNull(z.number().int()),
      note: orNull(z.string()),
      writtenAt: z.iso.datetime(),
      struck: z.boolean(),
    }),
  ),
});

/** What a family noted it gave at another household's function, kept by its number (956). */
const exportedGivenGiftSchema = z.object({
  household: z.string(),
  method: z.string(),
  amountMinor: orNull(z.number().int()),
  note: orNull(z.string()),
  givenOn: z.string(),
});

/** What a vendor told the waitlist, by the number it gave (decision 1104). */
const exportedVendorInterestSchema = z.object({
  name: z.string(),
  business: z.string(),
  phone: z.string(),
  email: z.string(),
  categories: z.array(z.string()),
  area: z.string(),
  town: z.string(),
  link: z.string(),
  note: z.string(),
  createdAt: z.iso.datetime(),
});

/**
 * A function the proved number belongs to (ADR 0013), as host or co-host, with what the family
 * wrote about it. K1.3 adds the family pack's guests and gifts once they move onto functions.
 */
const exportedOccasionSchema = z.object({
  role: z.string(),
  kind: z.string(),
  title: z.string(),
  status: z.string(),
  date: z.iso.date().nullable(),
  guestEstimate: z.int().nullable(),
  budgetMinor: z.int().nullable(),
  ceremonies: z.array(
    z.object({ kind: z.string(), name: z.string(), date: z.iso.date().nullable() }),
  ),
  /** The plan's tasks, and the vendors the family added with what it paid them (K1.5, K1.6). */
  tasks: z.array(z.object({ key: orNull(z.string()), title: z.string(), done: z.boolean() })),
  vendors: z.array(
    z.object({
      category: z.string(),
      name: z.string(),
      phone: z.string(),
      agreedMinor: z.int().nullable(),
      paidMinor: z.int(),
    }),
  ),
  createdAt: z.iso.datetime(),
});

/**
 * A buyer's own copy of everything held about them, for the UK GDPR right of access (doc 09). The
 * address is proved with an emailed code, as a ticket lookup is, because buyers have no accounts.
 *
 * Sensitive answers are included on purpose. Doc 09 leaves them out of an organiser's export, but
 * this one goes to the person who gave them, and a subject access request that hid their own
 * answers from them would not be one.
 */
export const buyerDataExportSchema = z.object({
  /** Whichever was proved: the address, or the Nepali mobile (decision 453). */
  email: orNull(z.string()),
  phone: orNull(z.string()),
  requestedAt: z.iso.datetime(),
  /** Set only if the address also has a sign-in account, which most buyers do not. */
  account: orNull(z.object({ name: z.string(), createdAt: z.iso.datetime() })),
  orders: z.array(exportedOrderSchema),
  reports: z.array(exportedReportSchema),
  /** Complaints to Mela, by the address they were made from (decision 805). */
  complaints: z.array(exportedComplaintSchema),
  /** A palace family's bookings, by a number they proved (decision 801). */
  bookings: z.array(exportedBookingSchema),
  /** What the proved number noted its family gave at other households' functions (957). */
  givenGifts: z.array(exportedGivenGiftSchema),
  /** The vendor waitlist's row for the proved number, or address (1104). */
  vendorInterest: z.array(exportedVendorInterestSchema),
  /** The functions the proved number is a member of (K1.1). None for an address. */
  occasions: z.array(exportedOccasionSchema),
});

/**
 * The UK GDPR right to erasure (doc 09). Personal fields are pseudonymised rather than deleted,
 * because the money has to stay explainable for years: an order keeps its code, its totals and
 * its payment, and loses the person. The counts are what the page tells the buyer it did.
 */
export const erasureResultSchema = z.object({
  erasedAt: z.iso.datetime(),
  orders: z.number().int(),
  tickets: z.number().int(),
  /** Answers given at checkout, which are deleted outright rather than pseudonymised. */
  answers: z.number().int(),
  checkouts: z.number().int(),
  reports: z.number().int(),
  /** A palace family's bookings: the family goes, the money and receipt numbers stay (801). */
  bookings: z.number().int(),
  /** The sagun ledger of those bookings and what the number noted it gave, deleted (957). */
  gifts: z.number().int(),
  /**
   * `removed` when a sign-in account went with it, `none` when the address had none, and `kept`
   * when it belongs to an organisation's team: that account is how an organiser runs their events,
   * so it is left alone and the page says so.
   */
  account: z.enum(['removed', 'kept', 'none']),
});

export type RequestBuyerData = z.infer<typeof requestBuyerDataSchema>;
/** What the form holds, where `purpose` has not been defaulted yet. */
export type RequestBuyerDataInput = z.input<typeof requestBuyerDataSchema>;
export type BuyerDataPurpose = (typeof BUYER_DATA_PURPOSES)[number];
export type VerifyBuyerData = z.infer<typeof verifyBuyerDataSchema>;
export type BuyerDataExport = z.infer<typeof buyerDataExportSchema>;
export type ErasureResult = z.infer<typeof erasureResultSchema>;
