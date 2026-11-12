import { describe, expect, it } from 'vitest';

import { invoiceFor, shouldInvoice, type InvoicedOrder, type Seller } from './invoice.js';

/** Two Rs 1,500 tickets with Rs 300 off, and Rs 135 of Mela's fee passed on. */
const ORDER: InvoicedOrder = {
  currency: 'NPR',
  subtotalMinor: 300_000,
  discountMinor: 30_000,
  vatMinor: 0,
  vatRateBp: 0,
  totalMinor: 283_500,
  firstName: 'Sita',
  lastName: 'Gurung',
  paidAt: new Date('2026-11-12T06:00:00Z'),
};
const SELLER: Seller = { name: 'Dhun Live', currency: 'NPR', taxNumber: '301234567' };

describe('which orders are invoiced', () => {
  it('is a paid rupee order from an organiser with a PAN', () => {
    expect(shouldInvoice(ORDER, SELLER)).toBe(true);
  });

  it('is not a free order, a pound order, or one from an organiser with no PAN', () => {
    expect(shouldInvoice({ ...ORDER, totalMinor: 0 }, SELLER)).toBe(false);
    expect(shouldInvoice({ ...ORDER, currency: 'GBP' }, SELLER)).toBe(false);
    expect(shouldInvoice(ORDER, { ...SELLER, taxNumber: null })).toBe(false);
  });
});

describe('an invoice', () => {
  it('is the tickets after the discount, with Mela’s fees beside them, under a PAN alone', () => {
    expect(invoiceFor(ORDER, { ...SELLER, taxNumber: '301234567' })).toEqual({
      kind: 'INVOICE',
      fiscalYear: '2083/84',
      sellerName: 'Dhun Live',
      sellerTaxNumber: '301234567',
      buyerName: 'Sita Gurung',
      currency: 'NPR',
      ticketsMinor: 270_000,
      vatRateBp: 0,
      vatMinor: 0,
      feesMinor: 13_500,
      totalMinor: 283_500,
      issuedAt: ORDER.paidAt,
    });
  });

  it('is a tax invoice, showing the VAT inside the tickets, once the organiser charges VAT', () => {
    const invoice = invoiceFor(
      { ...ORDER, vatRateBp: 1300, vatMinor: 31_062 },
      { ...SELLER, taxNumber: '301234567' },
    );

    expect(invoice).toMatchObject({ kind: 'TAX_INVOICE', vatRateBp: 1300, vatMinor: 31_062 });
  });
});
