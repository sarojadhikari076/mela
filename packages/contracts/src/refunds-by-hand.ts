import { z } from 'zod';

import { moneySchema } from './catalog.js';
import { orNull } from './nullable.js';
import { pageQuerySchema, pageSchema } from './pagination.js';
import { PAYMENT_PROVIDERS } from './payments.js';

/**
 * Refunds a person sends (decision 465): an eSewa refund, which eSewa has no call for, and a part
 * of a Khalti payment, which Khalti's refund call can't be trusted with. Staff send each from the
 * wallet's merchant portal and say so here. Nepal's ICT standard gives seven days.
 */
export const REFUND_BY_HAND_DAYS = 7;

export const REFUNDS_BY_HAND_VIEWS = ['waiting', 'done'] as const;

export const listRefundsByHandQuerySchema = pageQuerySchema.extend({
  view: z.enum(REFUNDS_BY_HAND_VIEWS).default('waiting'),
});

export const refundByHandSchema = z.object({
  id: z.uuid(),
  status: z.enum(['PENDING', 'SUCCEEDED', 'FAILED']),
  amount: moneySchema,
  provider: z.enum(PAYMENT_PROVIDERS),
  /** The wallet's own id for the payment, which its merchant portal finds it by. */
  paymentReference: z.string(),
  order: z.object({ id: z.uuid(), code: z.string() }),
  organization: z.object({ id: z.uuid(), name: z.string() }),
  event: z.object({ id: z.uuid(), name: z.string() }),
  buyer: z.object({ name: z.string(), email: z.string(), phone: z.string() }),
  createdAt: z.iso.datetime(),
  /** Seven days after it was asked for. */
  dueAt: z.iso.datetime(),
  handReference: orNull(z.string()),
  handledByName: orNull(z.string()),
  finishedAt: z.iso.datetime().nullable(),
  failureReason: orNull(z.string()),
});

export const refundByHandListSchema = pageSchema(refundByHandSchema);

/** What the wallet's portal gave as the refund's reference, so it can be found there again. */
export const markRefundSentSchema = z.strictObject({
  reference: z
    .string()
    .trim()
    .min(4, 'Enter the reference the wallet gave the refund')
    .max(100, 'Use 100 characters or fewer'),
});

export const markRefundFailedSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(10, 'Say why, in at least 10 characters')
    .max(500, 'Use 500 characters or fewer'),
});

export type ListRefundsByHandQuery = z.infer<typeof listRefundsByHandQuerySchema>;
export type RefundByHand = z.infer<typeof refundByHandSchema>;
export type RefundByHandList = z.infer<typeof refundByHandListSchema>;
export type MarkRefundSent = z.infer<typeof markRefundSentSchema>;
export type MarkRefundFailed = z.infer<typeof markRefundFailedSchema>;
