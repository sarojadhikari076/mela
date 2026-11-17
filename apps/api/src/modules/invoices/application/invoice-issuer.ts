import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { invoiceFor, shouldInvoice } from '../domain/invoice.js';
import { InvoicesRepository } from '../infrastructure/invoices.repository.js';

import { DocumentNumbers } from './document-numbers.js';

/**
 * Issues a paid order's invoice in the transaction that pays it (decision 468), so an order and
 * its invoice exist together or not at all, and its number is used or given back with it. Online
 * checkouts and box office sales both call it; a second call for one order issues nothing more.
 */
@Injectable()
export class InvoiceIssuer {
  constructor(
    private readonly invoices: InvoicesRepository,
    private readonly numbers: DocumentNumbers,
  ) {}

  /** Last in the transaction where it can be, since the number's row stays locked until commit. */
  async issueFor(transaction: Prisma.TransactionClient, orderId: string): Promise<void> {
    const order = await this.invoices.orderToInvoice(transaction, orderId);

    if (!order || order.invoice) {
      return;
    }

    const organization = await this.invoices.seller(transaction, order.organizationId);
    const seller = {
      name: organization.name,
      currency: organization.currency.trim(),
      taxNumber: organization.vatNumber,
    };
    const paid = { ...order, currency: order.currency.trim() };

    if (!shouldInvoice(paid, seller) || seller.taxNumber === null) {
      return;
    }

    const draft = invoiceFor(paid, { ...seller, taxNumber: seller.taxNumber });
    const number = await this.numbers.next(transaction, {
      organizationId: order.organizationId,
      series: 'INVOICE',
      fiscalYear: draft.fiscalYear,
    });

    await this.invoices.create(transaction, {
      ...draft,
      organizationId: order.organizationId,
      orderId: order.id,
      number,
    });
  }
}
