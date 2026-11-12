import { z } from 'zod';

import { moneySchema } from './catalog.js';
import { SUPPORTED_CURRENCIES } from './currency.js';
import { daySchema } from './orders.js';

/**
 * Kathmandu's reported rate on tickets until an accountant confirms each municipality's (doc 16):
 * the report's starting point, which the organiser can change (decision 469).
 */
export const DEFAULT_ENTERTAINMENT_TAX_BP = 500;

/** The most a report will apply, so a typo of 500% can't produce a figure anyone files. */
export const MAX_ENTERTAINMENT_TAX_BP = 5000;

export const entertainmentTaxQuerySchema = z.strictObject({
  /** Paid on or after this day, in the organisation's country. */
  from: daySchema,
  /** Paid on or before this day, the whole of it included. */
  to: daySchema,
  /** Basis points. Left out, the platform's default. */
  rateBp: z.coerce.number().int().min(0).max(MAX_ENTERTAINMENT_TAX_BP).optional(),
});

export type EntertainmentTaxQuery = z.infer<typeof entertainmentTaxQuerySchema>;

/** One event's admissions in the period, and the tax on them. */
export const entertainmentTaxLineSchema = z.object({
  event: z.object({ id: z.uuid(), name: z.string(), startsAt: z.iso.datetime() }),
  /** Admission tickets kept: sold, less any given back. */
  tickets: z.number().int().nonnegative(),
  /** What those admissions sold for after discounts, without VAT or Mela's fees. */
  admissions: moneySchema,
  tax: moneySchema,
});

export const entertainmentTaxReportSchema = z.object({
  currency: z.enum(SUPPORTED_CURRENCIES),
  rateBp: z.number().int(),
  lines: z.array(entertainmentTaxLineSchema),
  total: z.object({
    tickets: z.number().int().nonnegative(),
    admissions: moneySchema,
    tax: moneySchema,
  }),
});

export type EntertainmentTaxReport = z.infer<typeof entertainmentTaxReportSchema>;
