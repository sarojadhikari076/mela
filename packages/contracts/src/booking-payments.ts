import { z } from 'zod';

import { calendarDateSchema } from './bookings.js';
import { LANGUAGES } from './languages.js';
import { orNull } from './nullable.js';
import { singleLine } from './text.js';
import { BASIS_POINTS } from './venues.js';

/**
 * A booking's money (doc 22, P1f; decisions 722 to 726). The family pays the venue itself, by cash,
 * its QR, its bank, a cheque or a wallet; Mela records it (decision 663). A payment is recorded,
 * then confirmed only when a cashier has seen the money arrive, which is when its receipt is
 * issued, numbered on the venue's receipt series (decision 720). Nothing is deleted: a mistake is
 * voided with a reason. Every amount is in minor units of the venue's currency.
 */

export const PAYMENT_METHODS = ['CASH', 'QR', 'BANK', 'CHEQUE', 'WALLET'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ['RECORDED', 'CONFIRMED', 'VOIDED'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const INSTALMENT_STAGES = ['ADVANCE', 'INSTALMENT', 'BALANCE'] as const;
export type InstalmentStage = (typeof INSTALMENT_STAGES)[number];

export const PAYER_MAX_LENGTH = 80;
export const PAYMENT_REFERENCE_MAX_LENGTH = 60;
export const VENUE_BILL_NUMBER_MAX_LENGTH = 30;
export const VOID_REASON_MAX_LENGTH = 300;
/** Payers and instalments in between: a family is a few people, a schedule a few dates. */
export const MAX_PAYERS = 6;
export const MAX_INSTALMENTS_BETWEEN = 6;
/** Rs 1 crore: more than any hall is paid at once, and inside a 32-bit integer. */
export const MAX_PAYMENT_MINOR = 1_000_000_000;

const share = z.int().min(1).max(BASIS_POINTS);
const amount = z.int().min(1).max(MAX_PAYMENT_MINOR);
const payerName = singleLine(PAYER_MAX_LENGTH).min(1, 'Say who pays');
const optionalText = (max: number) =>
  orNull(singleLine(max)).transform((value) => (value === '' ? null : value));

// ---- The schedule ----------------------------------------------------------------------------

/**
 * The schedule a family agrees: the all-in total, any instalments in between, and how its payers
 * share each one. The advance and the balance's day come from the venue's terms.
 */
export const scheduleInputSchema = z.strictObject({
  totalMinor: amount,
  between: z
    .array(z.strictObject({ dueOn: calendarDateSchema, shareBp: share }))
    .max(MAX_INSTALMENTS_BETWEEN),
  payers: z
    .array(z.strictObject({ name: payerName, shareBp: share }))
    .min(1)
    .max(MAX_PAYERS)
    .refine(
      (payers) => payers.reduce((total, { shareBp }) => total + shareBp, 0) === BASIS_POINTS,
      'The payers’ shares make the whole',
    ),
});

export const instalmentSchema = z.object({
  id: z.uuid(),
  stage: z.enum(INSTALMENT_STAGES),
  sequence: z.int(),
  dueOn: calendarDateSchema,
  payer: z.string(),
  amountMinor: z.int(),
  paidMinor: z.int(),
  dueMinor: z.int(),
  overdue: z.boolean(),
});

// ---- Payments and receipts -------------------------------------------------------------------

export const recordPaymentInputSchema = z.strictObject({
  /** The dashboard's key for this one payment, so a retried tap records it once. */
  key: z.uuid(),
  amountMinor: amount,
  method: z.enum(PAYMENT_METHODS),
  payer: payerName,
  reference: optionalText(PAYMENT_REFERENCE_MAX_LENGTH),
  venueBillNumber: optionalText(VENUE_BILL_NUMBER_MAX_LENGTH),
  /** The cashier has the money: in their hand, or seen in the venue's own account. */
  seen: z.boolean(),
});

export const confirmPaymentInputSchema = z.strictObject({
  venueBillNumber: optionalText(VENUE_BILL_NUMBER_MAX_LENGTH),
});

export const voidPaymentInputSchema = z.strictObject({
  reason: singleLine(VOID_REASON_MAX_LENGTH).min(3, 'Say why'),
});

export const receiptSummarySchema = z.object({
  id: z.uuid(),
  /** As it is printed: "2083/84-0007". */
  number: z.string(),
  issuedAt: z.iso.datetime(),
  voided: z.boolean(),
  /** The family's link to it, to send by SMS, WhatsApp or Viber. */
  link: z.string(),
});

export const bookingPaymentSchema = z.object({
  id: z.uuid(),
  amountMinor: z.int(),
  method: z.enum(PAYMENT_METHODS),
  payer: z.string(),
  reference: orNull(z.string()),
  venueBillNumber: orNull(z.string()),
  status: z.enum(PAYMENT_STATUSES),
  receivedByName: z.string(),
  recordedAt: z.iso.datetime(),
  confirmedByName: orNull(z.string()),
  confirmedAt: orNull(z.iso.datetime()),
  voidedAt: orNull(z.iso.datetime()),
  voidReason: orNull(z.string()),
  receipt: orNull(receiptSummarySchema),
});

/** Everything about a booking's money, for its page. */
export const bookingMoneySchema = z.object({
  currency: z.string(),
  /** Null until a schedule is agreed. */
  totalMinor: orNull(z.int()),
  instalments: z.array(instalmentSchema),
  paidMinor: z.int(),
  dueMinor: z.int(),
  overdueMinor: z.int(),
  overpaidMinor: z.int(),
  /** Money recorded and not yet seen arrive. */
  waitingMinor: z.int(),
  advanceCovered: z.boolean(),
  payments: z.array(bookingPaymentSchema),
});

// ---- Takings and money due -------------------------------------------------------------------

export const takingsQuerySchema = z.strictObject({
  from: calendarDateSchema,
  to: calendarDateSchema,
});

const byMethod = z.object(
  Object.fromEntries(PAYMENT_METHODS.map((method) => [method, z.int()])) as Record<
    PaymentMethod,
    z.ZodInt
  >,
);

const takingsFields = {
  byMethod,
  confirmedMinor: z.int(),
  confirmedCount: z.int(),
  waitingMinor: z.int(),
  waitingCount: z.int(),
  voidedMinor: z.int(),
  voidedCount: z.int(),
};

export const takingsSchema = z.object({
  currency: z.string(),
  from: calendarDateSchema,
  to: calendarDateSchema,
  cashiers: z.array(z.object({ cashierId: z.uuid(), cashierName: z.string(), ...takingsFields })),
  total: z.object(takingsFields),
});

export const moneyDueQuerySchema = z.strictObject({ by: calendarDateSchema });

export const moneyDueSchema = z.object({
  currency: z.string(),
  by: calendarDateSchema,
  bookings: z.array(
    z.object({
      bookingId: z.uuid(),
      familyName: z.string(),
      /** The function's day. */
      date: calendarDateSchema,
      /** Owed on instalments due by the day asked about. */
      dueByMinor: z.int(),
      overdueMinor: z.int(),
      nextDueOn: orNull(calendarDateSchema),
    }),
  ),
  dueByMinor: z.int(),
  overdueMinor: z.int(),
});

// ---- The family's receipt --------------------------------------------------------------------

export const receiptQuerySchema = z.strictObject({ language: z.enum(LANGUAGES).optional() });

/** The receipt as the family's link shows it, in their language (decision 723). */
export const publicReceiptSchema = z.object({
  language: z.enum(LANGUAGES),
  title: z.string(),
  venueName: z.string(),
  number: z.string(),
  issuedBs: z.string(),
  issuedAd: z.string(),
  amount: z.string(),
  amountInWords: z.string(),
  rows: z.array(z.object({ label: z.string(), value: z.string() })),
  notice: z.string(),
  voided: orNull(z.string()),
});

export type ScheduleInput = z.infer<typeof scheduleInputSchema>;
export type InstalmentView = z.infer<typeof instalmentSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentInputSchema>;
export type ConfirmPaymentInput = z.infer<typeof confirmPaymentInputSchema>;
export type VoidPaymentInput = z.infer<typeof voidPaymentInputSchema>;
export type BookingPaymentView = z.infer<typeof bookingPaymentSchema>;
export type ReceiptSummary = z.infer<typeof receiptSummarySchema>;
export type BookingMoney = z.infer<typeof bookingMoneySchema>;
export type TakingsQuery = z.infer<typeof takingsQuerySchema>;
export type TakingsView = z.infer<typeof takingsSchema>;
export type MoneyDueQuery = z.infer<typeof moneyDueQuerySchema>;
export type MoneyDue = z.infer<typeof moneyDueSchema>;
export type ReceiptQuery = z.infer<typeof receiptQuerySchema>;
export type PublicReceipt = z.infer<typeof publicReceiptSchema>;
