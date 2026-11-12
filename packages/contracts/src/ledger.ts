import { z } from 'zod';

import { moneySchema } from './catalog.js';
import { SUPPORTED_CURRENCIES } from './currency.js';
import { pageQuerySchema, pageSchema } from './pagination.js';

/**
 * What can move money between Mela and an organiser outside the organiser's own Stripe account
 * (decision 463): proceeds of an order Mela collected, and Mela's fee on a box office sale the
 * organiser was paid for at the door; a payout to the organiser's bank, and its return when the
 * bank refuses it or staff cancel it (decision 466). The sign of each is fixed by the database.
 */
export const LEDGER_KINDS = [
  'SALE_PROCEEDS',
  'BOX_OFFICE_FEE',
  'BOX_OFFICE_FEE_REVERSED',
  'REFUND',
  'PAYOUT',
  'PAYOUT_RETURNED',
  'BOX_OFFICE_FEE_PAID',
  'ADJUSTMENT',
] as const;

export type LedgerKind = (typeof LEDGER_KINDS)[number];

/**
 * One currency's position. `balance` is everything: positive is what Mela owes the organiser,
 * negative what the organiser owes Mela. `available` is the part a payout could send today, and
 * `held` the proceeds still waiting out their hold, the first of which ends at `nextReleaseAt`.
 */
export const ledgerBalanceSchema = z.object({
  currency: z.enum(SUPPORTED_CURRENCIES),
  balance: moneySchema,
  available: moneySchema,
  held: moneySchema,
  nextReleaseAt: z.iso.datetime().nullable(),
  /** Every order's proceeds Mela has collected for the organiser, after Mela's own fee. */
  collected: moneySchema,
  /** Mela's fee on door sales, not yet netted off a payout or invoiced. */
  boxOfficeFeesOwed: moneySchema,
});

export const ledgerSummarySchema = z.object({
  currencies: z.array(ledgerBalanceSchema),
  /** How this organiser's proceeds are held: days after their event ends, or after each sale. */
  hold: z.object({ basis: z.enum(['EVENT_END', 'PAYMENT']), days: z.number().int().nonnegative() }),
});

export const ledgerEntrySchema = z.object({
  id: z.uuid(),
  kind: z.enum(LEDGER_KINDS),
  amount: moneySchema,
  occurredAt: z.iso.datetime(),
  /** When proceeds come out of their hold. Null for everything that is not held. */
  availableAt: z.iso.datetime().nullable(),
  order: z.object({ id: z.uuid(), code: z.string() }).nullable(),
  event: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  /** Why, for an adjustment. Empty otherwise. */
  memo: z.string(),
});

export const ledgerStatementQuerySchema = pageQuerySchema.extend({
  currency: z.enum(SUPPORTED_CURRENCIES),
});

export const ledgerStatementSchema = pageSchema(ledgerEntrySchema);

export const ledgerExportQuerySchema = z.object({
  currency: z.enum(SUPPORTED_CURRENCIES),
});

export type LedgerBalance = z.infer<typeof ledgerBalanceSchema>;
export type LedgerSummary = z.infer<typeof ledgerSummarySchema>;
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;
export type LedgerStatement = z.infer<typeof ledgerStatementSchema>;
export type LedgerStatementQuery = z.infer<typeof ledgerStatementQuerySchema>;
export type LedgerExportQuery = z.infer<typeof ledgerExportQuerySchema>;
