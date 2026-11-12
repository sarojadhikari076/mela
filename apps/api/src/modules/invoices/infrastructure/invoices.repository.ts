import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import type { InvoiceDraft } from '../domain/invoice.js';

/** `invoice` and `invoice_sequence`, owned by this module (decision 468). */
@Injectable()
export class InvoicesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The next number in this organiser's fiscal year. The row stays locked until the caller's
   * transaction ends, so a second payment waits for the first: if the first rolls back, so does
   * its number, and the next payment takes it. That is what keeps the numbers without gaps.
   */
  async nextNumber(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    fiscalYear: string,
  ): Promise<number> {
    const [row] = await transaction.$queryRaw<{ lastNumber: number }[]>`
      INSERT INTO invoice_sequence (organization_id, fiscal_year, last_number)
      VALUES (${organizationId}::uuid, ${fiscalYear}, 1)
      ON CONFLICT (organization_id, fiscal_year)
      DO UPDATE SET last_number = invoice_sequence.last_number + 1
      RETURNING last_number AS "lastNumber"`;

    if (!row) {
      throw new Error('The invoice sequence returned no number');
    }

    return row.lastNumber;
  }

  async create(
    transaction: Prisma.TransactionClient,
    data: InvoiceDraft & { organizationId: string; orderId: string; number: number },
  ): Promise<void> {
    await transaction.invoice.create({ data });
  }

  /** The order and organiser, read in the payment's transaction, as an invoice needs them. */
  orderToInvoice(transaction: Prisma.TransactionClient, orderId: string) {
    return transaction.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        organizationId: true,
        currency: true,
        subtotalMinor: true,
        discountMinor: true,
        vatMinor: true,
        vatRateBp: true,
        totalMinor: true,
        firstName: true,
        lastName: true,
        paidAt: true,
        invoice: { select: { id: true } },
      },
    });
  }

  /** Who sells, and under which PAN, as it is at the moment of the sale. */
  seller(transaction: Prisma.TransactionClient, organizationId: string) {
    return transaction.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { name: true, currency: true, vatNumber: true },
    });
  }

  /** With what its PDF lists: the order's lines and the event they were for. */
  findForOrder(orderId: string, organizationId: string) {
    return this.prisma.invoice.findUnique({
      where: { orderId_organizationId: { orderId, organizationId } },
      include: {
        order: {
          select: {
            code: true,
            language: true,
            items: {
              orderBy: { id: 'asc' },
              select: {
                nameSnapshot: true,
                quantity: true,
                unitPriceMinor: true,
                discountMinor: true,
              },
            },
            event: { select: { name: true } },
          },
        },
      },
    });
  }
}
