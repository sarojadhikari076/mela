import { z } from 'zod';

/**
 * A buyer's invoice for a paid rupee order, issued in the organiser's name (decision 468): a tax
 * invoice when the organiser is VAT-registered, otherwise an invoice under its PAN alone.
 */
export const INVOICE_KINDS = ['TAX_INVOICE', 'INVOICE'] as const;

export type InvoiceKind = (typeof INVOICE_KINDS)[number];

/** Enough to name it beside an order, and to offer it as a PDF. */
export const orderInvoiceSchema = z.object({
  kind: z.enum(INVOICE_KINDS),
  /** Nepal's, such as "2083/84". Numbers start again at 1 in each. */
  fiscalYear: z.string(),
  number: z.number().int().positive(),
  issuedAt: z.iso.datetime(),
});

export type OrderInvoice = z.infer<typeof orderInvoiceSchema>;

export const INVOICE_LANGUAGES = ['en', 'ne'] as const;

/** Which language the PDF is written in. Left out, the order's own. */
export const invoicePdfQuerySchema = z.strictObject({
  language: z.enum(INVOICE_LANGUAGES).optional(),
});
