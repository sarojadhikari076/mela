import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { writeOutboxEvent } from '#core/outbox/outbox.js';

import { InvoiceIssuer } from '../../invoices/index.js';
import {
  ORDER_PAID_TOPIC,
  OrdersRepository,
  type NewOrder,
  type OrderOpening,
} from '../../orders/index.js';
import { LedgerService } from '../../payouts/index.js';

/** The order as a seller has priced it, with the figures its ledger entry is read from. */
export type PaidOrderDraft = NewOrder & {
  kind?: 'SALE' | 'GUEST' | 'BOX_OFFICE';
  currency: string;
  totalMinor: number;
  platformFeeMinor: number;
  paidAt: Date;
};

/**
 * The one writer of a paid order, whoever sold it: checkout, the box office, a guest list
 * (decision 1077). Each used to assemble the same rows by hand, and two of the three added the
 * ledger and the invoice; a fourth seller would have been a fourth copy, where forgetting either
 * is silent. Everything here runs in the seller's transaction, so the order, its first line, the
 * email that sends its tickets, what Mela is owed and the buyer's invoice commit together or not
 * at all.
 */
@Injectable()
export class PaidOrders {
  constructor(
    private readonly orders: OrdersRepository,
    private readonly ledger: LedgerService,
    private readonly invoices: InvoiceIssuer,
  ) {}

  async record(
    transaction: Prisma.TransactionClient,
    draft: PaidOrderDraft,
    opening: OrderOpening,
  ): Promise<string> {
    const { organizationId, currency, totalMinor, platformFeeMinor, paidAt } = draft;
    const kind = draft.kind ?? 'SALE';
    const id = await this.orders.create(transaction, draft);

    await this.orders.recordEvent(transaction, { order: { id, organizationId }, ...opening });
    // Sends the tickets, from the order's own transaction: no paid order without its email.
    await writeOutboxEvent(transaction, ORDER_PAID_TOPIC, { orderId: id });

    // A guest is given a place, not sold one: nothing is owed and there is nothing to invoice.
    if (kind === 'GUEST') {
      return id;
    }

    // What Mela now owes the organiser, or is owed by them (decisions 456, 463).
    await this.ledger.recordPaidOrder(transaction, {
      id,
      organizationId,
      kind,
      currency,
      totalMinor,
      platformFeeMinor,
      paymentProvider: draft.paymentProvider ?? null,
      paymentAccountId: draft.paymentAccountId ?? null,
      paidAt,
    });
    // Last: the invoice number's row stays locked until this commits (decision 468).
    await this.invoices.issueFor(transaction, id);

    return id;
  }
}
