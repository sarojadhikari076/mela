import { z } from 'zod';

import { INSTALMENT_STAGES, PAYMENT_METHODS } from './booking-payments.js';
import { BOOKING_OCCASIONS, BOOKING_STATUSES, calendarDateSchema } from './bookings.js';
import { headcountSchema } from './family-guests.js';
import { LANGUAGES } from './languages.js';
import { orNull } from './nullable.js';
import { smsNumberFields } from './phone.js';
import { singleLine } from './text.js';

/**
 * The family's page (doc 22, "The family pack"; P2a, decisions 921 to 925): a booking as the
 * family reads it, reached by a code texted to the host's or a delegate's mobile, with no account.
 * The venue reads none of this (rule 4).
 */

/**
 * What a delegate may do beyond seeing the function itself (decision 924). A set, so a later
 * slice adds one without reshaping anything: `GUESTS` invites households and reads their answers
 * (P2b); `GIFT_TABLE` writes at the gift table and `GIFTS` reads the ledger and its totals (P2d,
 * decision 951).
 */
export const DELEGATE_PERMISSIONS = ['MONEY', 'GUESTS', 'GIFT_TABLE', 'GIFTS'] as const;
export type DelegatePermission = (typeof DELEGATE_PERMISSIONS)[number];

/**
 * The bookings a family reads: anything the venue has held for them. An enquiry is the venue's
 * lead, with no hall held and nothing to pay, so it isn't the family's yet, nor is a hold that
 * lapsed back into one; the function a palace booking made is the family's while one of its
 * bookings is in these (decision 1118).
 */
export const FAMILY_BOOKING_STATUSES = ['HELD', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const;

/** Who a proved number is on a booking: its host, or someone the host trusts. */
export const FAMILY_ROLES = ['HOST', 'DELEGATE'] as const;
export type FamilyRole = (typeof FAMILY_ROLES)[number];

/** A family is a few people; each delegate is a number that can ask for codes. */
export const MAX_DELEGATES = 10;
export const DELEGATE_NAME_MAX_LENGTH = 80;
export const FAMILY_CODE_LENGTH = 6;

/** The header a proved browser sends its proof in, so no URL or log ever holds it. */
export const FAMILY_TOKEN_HEADER = 'x-family-token';

// ---- Getting in --------------------------------------------------------------------------------

/** A mobile asks for a code. The answer is the same whether or not the number is known. */
export const familyCodeRequestSchema = z.strictObject({
  ...smsNumberFields,
  language: z.enum(LANGUAGES).optional(),
});

export const familyCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, `Enter the ${String(FAMILY_CODE_LENGTH)}-digit code we sent`);

/** The code typed back, which proves the number. */
export const familySessionRequestSchema = z.strictObject({
  ...smsNumberFields,
  code: familyCodeSchema,
});

/** The browser's proof of the number, kept until it ends, and sent with every request. */
export const familySessionSchema = z.object({
  token: z.string(),
  expiresAt: z.iso.datetime(),
});

// ---- Delegates ---------------------------------------------------------------------------------

const delegateName = singleLine(DELEGATE_NAME_MAX_LENGTH).min(1, 'Enter their name');
const permissions = z
  .array(z.enum(DELEGATE_PERMISSIONS))
  .max(DELEGATE_PERMISSIONS.length)
  .refine((chosen) => new Set(chosen).size === chosen.length, 'Choose each once');

/** Someone the host trusts, as the host adds them: a name, a mobile Mela texts, what they may do. */
export const newDelegateSchema = z.strictObject({
  name: delegateName,
  ...smsNumberFields,
  permissions,
});

/** What the host may change about someone they added: what they may do. */
export const delegateChangeSchema = z.strictObject({ permissions });

export const delegateSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  /** E.164, which the host typed and the delegate proves. */
  phone: z.string(),
  permissions: z.array(z.enum(DELEGATE_PERMISSIONS)),
  addedAt: z.iso.datetime(),
});

// ---- The family's view of a booking ------------------------------------------------------------

/** Who the reader is on this booking, and so what the page shows them. */
export const familyAccessSchema = z.object({
  role: z.enum(FAMILY_ROLES),
  /** The delegate's name as the host gave it; null for the host. */
  name: orNull(z.string()),
  /** Every permission for the host. */
  permissions: z.array(z.enum(DELEGATE_PERMISSIONS)),
});

/** The function, as every reader of the page sees it. */
export const familyBookingSummarySchema = z.object({
  id: z.uuid(),
  venueName: z.string(),
  familyName: z.string(),
  occasion: z.enum(BOOKING_OCCASIONS),
  status: z.enum(BOOKING_STATUSES),
  /** The day in the venue's clock; the page writes it in Bikram Sambat. */
  date: orNull(calendarDateSchema),
  hallName: orNull(z.string()),
  shiftName: orNull(z.string()),
  startMinute: orNull(z.int()),
  endMinute: orNull(z.int()),
  access: familyAccessSchema,
});

/** One stage of the payment schedule, and what it still owes. */
export const familyInstalmentSchema = z.object({
  stage: z.enum(INSTALMENT_STAGES),
  dueOn: calendarDateSchema,
  payer: z.string(),
  amountMinor: z.int(),
  paidMinor: z.int(),
  dueMinor: z.int(),
  overdue: z.boolean(),
});

/** A payment the venue has seen arrive, with its receipt and the family's link to it. */
export const familyReceiptSchema = z.object({
  id: z.uuid(),
  /** As it is printed: "2083/84-0007". */
  number: z.string(),
  amountMinor: z.int(),
  method: z.enum(PAYMENT_METHODS),
  payer: z.string(),
  issuedAt: z.iso.datetime(),
  voided: z.boolean(),
  link: z.string(),
});

/**
 * The money, for the host and a delegate with `MONEY`: what was agreed, what the venue has seen
 * arrive, and what falls due when. Never the cashiers' names or a void's reason, which are the
 * venue's own accounts.
 */
export const familyMoneySchema = z.object({
  currency: z.string(),
  /** The all-in total agreed; null until the family agrees a quote. */
  totalMinor: orNull(z.int()),
  paidMinor: z.int(),
  dueMinor: z.int(),
  overdueMinor: z.int(),
  /** Recorded by the venue, and not yet seen to arrive, so not yet receipted. */
  waitingMinor: z.int(),
  instalments: z.array(familyInstalmentSchema),
  receipts: z.array(familyReceiptSchema),
  /** What a cancellation by the agreed terms kept and is to refund; null for any other booking. */
  cancellation: orNull(z.object({ keptMinor: z.int(), refundMinor: z.int() })),
});

export const familyBookingSchema = familyBookingSummarySchema.extend({
  /** The plates the family agreed, once they have agreed a quote. */
  plates: orNull(z.int()),
  /** Null without `MONEY`. */
  money: orNull(familyMoneySchema),
  /** The people the host trusts: for the host alone, null for anyone else. */
  delegates: orNull(z.array(delegateSchema)),
  /** The expected headcount (P2b), which every reader of the page sees. */
  headcount: headcountSchema,
});

export const familyBookingListSchema = z.object({
  bookings: z.array(familyBookingSummarySchema),
});

export type FamilyCodeRequest = z.infer<typeof familyCodeRequestSchema>;
export type FamilySessionRequest = z.infer<typeof familySessionRequestSchema>;
export type FamilySession = z.infer<typeof familySessionSchema>;
export type NewDelegate = z.infer<typeof newDelegateSchema>;
export type DelegateChange = z.infer<typeof delegateChangeSchema>;
export type DelegateView = z.infer<typeof delegateSchema>;
export type FamilyAccess = z.infer<typeof familyAccessSchema>;
export type FamilyBookingSummary = z.infer<typeof familyBookingSummarySchema>;
export type FamilyInstalment = z.infer<typeof familyInstalmentSchema>;
export type FamilyReceipt = z.infer<typeof familyReceiptSchema>;
export type FamilyMoney = z.infer<typeof familyMoneySchema>;
export type FamilyBooking = z.infer<typeof familyBookingSchema>;
export type FamilyBookingList = z.infer<typeof familyBookingListSchema>;
