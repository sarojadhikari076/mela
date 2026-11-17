import type { PrismaClient } from '@mela/db';

import { invoiceFor, shouldInvoice } from '../modules/invoices/domain/invoice.js';
import { DocumentSequencesRepository } from '../modules/invoices/infrastructure/document-sequences.repository.js';

const RUPEE_ORGANISER_SLUG = 'dhun-live';
/** Invented, as on its identity check: a PAN that belongs to nobody. */
const PAN = '301234567';

/**
 * Decision 468: Dhun Live gives its PAN, without VAT, so each of its paid orders, online and at
 * the door, has an invoice numbered in the order it was paid, and the drawer and the buyer's page
 * offer it. The seed writes orders directly, so they get their invoices here, from the rules the
 * payment uses. Safe to repeat: an order with an invoice is left alone, and a PAN changed on screen
 * stays.
 */
export async function seedInvoices(prisma: PrismaClient) {
  const organization = await prisma.organization.findUnique({
    where: { slug: RUPEE_ORGANISER_SLUG },
  });

  if (!organization) {
    return;
  }

  const taxNumber = organization.vatNumber ?? PAN;

  if (organization.vatNumber === null) {
    await prisma.organization.update({
      where: { id: organization.id },
      data: { vatNumber: PAN, vatRateBp: 0 },
    });
  }

  const orders = await prisma.order.findMany({
    where: { organizationId: organization.id, invoice: { is: null } },
    orderBy: [{ paidAt: 'asc' }, { id: 'asc' }],
  });
  const seller = { name: organization.name, currency: organization.currency.trim(), taxNumber };
  const sequences = new DocumentSequencesRepository();

  for (const order of orders) {
    const paid = { ...order, currency: order.currency.trim() };

    if (!shouldInvoice(paid, seller)) {
      continue;
    }

    const draft = invoiceFor(paid, seller);

    await prisma.$transaction(async (transaction) => {
      // The payment's own numbering, on the invoice series (decision 720).
      const number = await sequences.next(transaction, {
        organizationId: organization.id,
        series: 'INVOICE',
        fiscalYear: draft.fiscalYear,
      });

      await transaction.invoice.create({
        data: { ...draft, organizationId: organization.id, orderId: order.id, number },
      });
    });
  }
}
