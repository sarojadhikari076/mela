import { z } from 'zod';

import { lookupCodeSchema, lookupEmailSchema } from './checkout.js';
import { ISSUE_KINDS, ISSUE_STATUSES } from './issues.js';
import { orNull } from './nullable.js';
import { ORDER_STATUSES } from './order-status.js';

/**
 * A buyer's own copy of everything held about them, for the UK GDPR right of access (doc 09). The
 * address is proved with an emailed code, as a ticket lookup is, because buyers have no accounts.
 *
 * Sensitive answers are included on purpose. Doc 09 leaves them out of an organiser's export, but
 * this one goes to the person who gave them, and a subject access request that hid their own
 * answers from them would not be one.
 */
export const requestBuyerDataSchema = z.strictObject({ email: lookupEmailSchema });

export const verifyBuyerDataSchema = z.strictObject({
  email: lookupEmailSchema,
  code: lookupCodeSchema,
});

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

const exportedReportSchema = z.object({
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

export const buyerDataExportSchema = z.object({
  email: z.string(),
  requestedAt: z.iso.datetime(),
  /** Set only if the address also has a sign-in account, which most buyers do not. */
  account: orNull(z.object({ name: z.string(), createdAt: z.iso.datetime() })),
  orders: z.array(exportedOrderSchema),
  reports: z.array(exportedReportSchema),
});

export type RequestBuyerData = z.infer<typeof requestBuyerDataSchema>;
export type VerifyBuyerData = z.infer<typeof verifyBuyerDataSchema>;
export type BuyerDataExport = z.infer<typeof buyerDataExportSchema>;
