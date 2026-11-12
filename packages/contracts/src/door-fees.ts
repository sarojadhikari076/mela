import { z } from 'zod';

import { moneySchema } from './catalog.js';
import { SUPPORTED_CURRENCIES } from './currency.js';
import { pageQuerySchema, pageSchema } from './pagination.js';

/**
 * Mela's fees on door sales still owed by one organisation in one currency (decision 470): not
 * netted off a paid payout, and not paid to Mela directly.
 */
export const doorFeesOwedSchema = z.object({
  organization: z.object({ id: z.uuid(), name: z.string() }),
  currency: z.enum(SUPPORTED_CURRENCIES),
  sales: z.number().int().positive(),
  amount: moneySchema,
  /** The oldest sale still owing, so the longest owed are chased first. */
  oldestSaleAt: z.iso.datetime(),
});

export type DoorFeesOwed = z.infer<typeof doorFeesOwedSchema>;

export const doorFeesOwedListSchema = pageSchema(doorFeesOwedSchema);

export const listDoorFeesOwedQuerySchema = pageQuerySchema;

export type ListDoorFeesOwed = z.infer<typeof listDoorFeesOwedQuerySchema>;

/** The organiser paid Mela what its door sales owe, by bank transfer with this reference. */
export const recordDoorFeePaymentSchema = z.strictObject({
  currency: z.enum(SUPPORTED_CURRENCIES),
  reference: z.string().trim().min(4, 'Enter the reference the bank gave the transfer').max(100),
});

export type RecordDoorFeePayment = z.infer<typeof recordDoorFeePaymentSchema>;

export const doorFeePaymentSchema = z.object({
  id: z.uuid(),
  amount: moneySchema,
  sales: z.number().int().positive(),
  reference: z.string(),
  receivedAt: z.iso.datetime(),
});

export type DoorFeePayment = z.infer<typeof doorFeePaymentSchema>;

export const doorFeeStatementQuerySchema = z.strictObject({
  currency: z.enum(SUPPORTED_CURRENCIES),
});
