import type { InvoiceKind } from '@mela/contracts';
import { nepaliFiscalYear } from '@mela/i18n';

/** What an order says about the money, as it was charged. */
export type InvoicedOrder = {
  currency: string;
  subtotalMinor: number;
  discountMinor: number;
  vatMinor: number;
  vatRateBp: number;
  totalMinor: number;
  firstName: string;
  lastName: string;
  paidAt: Date;
};

/** Who sells: the organiser, and the PAN it gave Mela, or none. */
export type Seller = { name: string; currency: string; taxNumber: string | null };

export type InvoiceDraft = {
  kind: InvoiceKind;
  fiscalYear: string;
  sellerName: string;
  sellerTaxNumber: string;
  buyerName: string;
  currency: string;
  ticketsMinor: number;
  vatRateBp: number;
  vatMinor: number;
  feesMinor: number;
  totalMinor: number;
  issuedAt: Date;
};

/**
 * A rupee order the buyer paid for, sold by an organiser with a PAN. Nepal asks a seller to give
 * an invoice for every sale, cash at the door included; a free order sells nothing, and an
 * organiser that hasn't given its PAN can't issue one, which its Settings say (decision 468).
 */
export function shouldInvoice(order: InvoicedOrder, seller: Seller): boolean {
  return order.currency === 'NPR' && seller.taxNumber !== null && order.totalMinor > 0;
}

/**
 * The invoice as the organiser issues it: the tickets, VAT included, are its sale; Mela's booking
 * and message fees are named beside them but are Mela's. Dated in the fiscal year it was paid in.
 */
export function invoiceFor(
  order: InvoicedOrder,
  seller: Seller & { taxNumber: string },
): InvoiceDraft {
  const ticketsMinor = order.subtotalMinor - order.discountMinor;

  return {
    kind: order.vatRateBp > 0 ? 'TAX_INVOICE' : 'INVOICE',
    fiscalYear: nepaliFiscalYear(order.paidAt),
    sellerName: seller.name,
    sellerTaxNumber: seller.taxNumber,
    buyerName: `${order.firstName} ${order.lastName}`.trim(),
    currency: order.currency,
    ticketsMinor,
    vatRateBp: order.vatRateBp,
    vatMinor: order.vatMinor,
    feesMinor: order.totalMinor - ticketsMinor,
    totalMinor: order.totalMinor,
    issuedAt: order.paidAt,
  };
}
