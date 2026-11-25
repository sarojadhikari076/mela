import { z } from 'zod';

import { calendarDateSchema } from './bookings.js';
import { orNull } from './nullable.js';
import { MAX_BUDGET_MINOR, OCCASION_CURRENCY } from './occasions.js';
import { singleLine } from './text.js';
import { VENDOR_CATEGORIES } from './vendor-interest.js';

/**
 * A function's money (K1.6, doc 24): every vendor in one list, booked on Mela or added by hand,
 * with what was agreed and what the family has paid; and the budget by category, planned against
 * agreed and paid. A record the family keeps: Mela moves none of it (decision 1088).
 */

/** How the family paid a vendor, as they'd say it. */
export const VENDOR_PAYMENT_METHODS = ['CASH', 'BANK', 'WALLET', 'CHEQUE', 'OTHER'] as const;

export type VendorPaymentMethod = (typeof VENDOR_PAYMENT_METHODS)[number];

export const MAX_OCCASION_VENDORS = 40;
export const MAX_VENDOR_PAYMENTS = 30;
export const OCCASION_VENDOR_NAME_MAX_LENGTH = 80;
export const OCCASION_NOTE_MAX_LENGTH = 200;

const amountSchema = z.int().min(0).max(MAX_BUDGET_MINOR);

/** A vendor the family found themselves: who, for what, and what was agreed, if they know. */
export const newOccasionVendorSchema = z.strictObject({
  category: z.enum(VENDOR_CATEGORIES),
  name: singleLine(OCCASION_VENDOR_NAME_MAX_LENGTH).min(1, 'Enter their name'),
  /** A Nepali mobile, kept so the family can call them; Mela texts no vendor from here. */
  phone: z.string().trim().max(20).default(''),
  agreedMinor: amountSchema.nullable().default(null),
  note: singleLine(OCCASION_NOTE_MAX_LENGTH).default(''),
});

export type NewOccasionVendor = z.input<typeof newOccasionVendorSchema>;
export type NewOccasionVendorValues = z.output<typeof newOccasionVendorSchema>;

export const occasionVendorChangeSchema = z
  .strictObject({
    category: z.enum(VENDOR_CATEGORIES).optional(),
    name: singleLine(OCCASION_VENDOR_NAME_MAX_LENGTH).min(1, 'Enter their name').optional(),
    phone: z.string().trim().max(20).optional(),
    agreedMinor: amountSchema.nullable().optional(),
    note: singleLine(OCCASION_NOTE_MAX_LENGTH).optional(),
  })
  .refine((change) => Object.keys(change).length > 0, 'Change something');

export type OccasionVendorChange = z.infer<typeof occasionVendorChangeSchema>;

export const newVendorPaymentSchema = z.strictObject({
  amountMinor: z.int().min(1, 'Enter what was paid').max(MAX_BUDGET_MINOR),
  paidOn: calendarDateSchema,
  method: z.enum(VENDOR_PAYMENT_METHODS),
  note: singleLine(OCCASION_NOTE_MAX_LENGTH).default(''),
});

export type NewVendorPayment = z.input<typeof newVendorPaymentSchema>;

export const vendorPaymentSchema = z.object({
  id: z.uuid(),
  amountMinor: z.int(),
  paidOn: calendarDateSchema,
  method: z.enum(VENDOR_PAYMENT_METHODS),
  note: z.string(),
});

export type VendorPayment = z.infer<typeof vendorPaymentSchema>;

/** Amounts and payments are null for a member who may see the vendors but not the money. */
export const occasionVendorSchema = z.object({
  id: z.uuid(),
  category: z.enum(VENDOR_CATEGORIES),
  name: z.string(),
  phone: z.string(),
  note: z.string(),
  agreedMinor: orNull(z.int()),
  paidMinor: orNull(z.int()),
  payments: orNull(z.array(vendorPaymentSchema)),
});

export type OccasionVendor = z.infer<typeof occasionVendorSchema>;

/** The function's sums, for a member with `MONEY`. */
export const moneyTotalsSchema = z.object({
  currency: z.literal(OCCASION_CURRENCY),
  /** The total the family set on the function. */
  budgetMinor: orNull(z.int()),
  /** The budget's lines added up. */
  plannedMinor: z.int(),
  agreedMinor: z.int(),
  paidMinor: z.int(),
  /** Agreed and not yet paid, never below nothing. */
  owedMinor: z.int(),
});

export type MoneyTotals = z.infer<typeof moneyTotalsSchema>;

export const occasionVendorListSchema = z.object({
  vendors: z.array(occasionVendorSchema),
  totals: orNull(moneyTotalsSchema),
});

export type OccasionVendorList = z.infer<typeof occasionVendorListSchema>;

/** One category's line: planned by the family, agreed with its vendors, paid to them. */
export const budgetLineSchema = z.object({
  category: z.enum(VENDOR_CATEGORIES),
  plannedMinor: orNull(z.int()),
  agreedMinor: z.int(),
  paidMinor: z.int(),
});

export type BudgetLine = z.infer<typeof budgetLineSchema>;

export const occasionBudgetSchema = z.object({
  lines: z.array(budgetLineSchema),
  totals: moneyTotalsSchema,
});

export type OccasionBudget = z.infer<typeof occasionBudgetSchema>;

export const budgetLineInputSchema = z.strictObject({
  /** Null takes the line away. */
  plannedMinor: amountSchema.nullable(),
});

export type BudgetLineInput = z.infer<typeof budgetLineInputSchema>;
