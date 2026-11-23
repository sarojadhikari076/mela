import { z } from 'zod';

import { moneySchema } from './catalog.js';
import { SUPPORTED_CURRENCIES } from './currency.js';
import { orNull } from './nullable.js';
import { pageQuerySchema, pageSchema } from './pagination.js';

/**
 * Payouts to an organiser's bank account of what Mela collected for them (decision 466). Asked for
 * by the owner, approved by Mela's staff, sent in the bank's bulk file, then paid or failed.
 */
export const BANK_PAYOUT_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'SENT',
  'PAID',
  'FAILED',
  'CANCELLED',
] as const;

export type BankPayoutStatus = (typeof BANK_PAYOUT_STATUSES)[number];

export const requestPayoutSchema = z.strictObject({
  /**
   * Made by the device for each body it sends (decision 1057), so a retry after a lost answer is
   * the same request, and a changed amount is a new one.
   */
  clientKey: z.uuid(),
  currency: z.enum(SUPPORTED_CURRENCIES),
  /** Minor units. Left out, everything available. */
  amountMinor: z.number().int().positive().optional(),
});

export const bankPayoutSchema = z.object({
  id: z.uuid(),
  status: z.enum(BANK_PAYOUT_STATUSES),
  amount: moneySchema,
  /** Where it goes, as it was when asked for. */
  bankName: z.string(),
  accountNumberLast4: z.string(),
  requestedAt: z.iso.datetime(),
  requestedByName: z.string(),
  approvedAt: z.iso.datetime().nullable(),
  sentAt: z.iso.datetime().nullable(),
  paidAt: z.iso.datetime().nullable(),
  bankReference: orNull(z.string()),
  failureReason: orNull(z.string()),
});

export const bankPayoutListSchema = pageSchema(bankPayoutSchema);

export const listPayoutsQuerySchema = pageQuerySchema;

/** Staff's queue: one status at a time, waiting ones first. */
export const listPlatformPayoutsQuerySchema = pageQuerySchema.extend({
  status: z.enum(BANK_PAYOUT_STATUSES).default('REQUESTED'),
});

export const platformPayoutSchema = bankPayoutSchema.extend({
  organization: z.object({ id: z.uuid(), name: z.string() }),
  accountName: z.string(),
  bankBranch: z.string(),
});

export const platformPayoutListSchema = pageSchema(platformPayoutSchema);

export const markPayoutPaidSchema = z.strictObject({
  reference: z.string().trim().min(4, 'Enter the reference the bank gave the transfer').max(100),
});

export const markPayoutFailedSchema = z.strictObject({
  reason: z.string().trim().min(10, 'Say why, in at least 10 characters').max(500),
});

export const exportPayoutsSchema = z.strictObject({
  payoutIds: z.array(z.uuid()).min(1).max(200),
});

export type RequestPayout = z.infer<typeof requestPayoutSchema>;
export type BankPayout = z.infer<typeof bankPayoutSchema>;
export type BankPayoutList = z.infer<typeof bankPayoutListSchema>;
export type ListPayoutsQuery = z.infer<typeof listPayoutsQuerySchema>;
export type ListPlatformPayoutsQuery = z.infer<typeof listPlatformPayoutsQuerySchema>;
export type PlatformPayout = z.infer<typeof platformPayoutSchema>;
export type PlatformPayoutList = z.infer<typeof platformPayoutListSchema>;
export type MarkPayoutPaid = z.infer<typeof markPayoutPaidSchema>;
export type MarkPayoutFailed = z.infer<typeof markPayoutFailedSchema>;
export type ExportPayouts = z.infer<typeof exportPayoutsSchema>;
