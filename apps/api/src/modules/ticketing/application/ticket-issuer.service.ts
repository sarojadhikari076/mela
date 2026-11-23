import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';

import { writeBuyerPush } from '../../notifications/index.js';
import { OrdersRepository, type OrderRecord } from '../../orders/index.js';
import { missingTickets } from '../domain/order-tickets.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

const ATTEMPTS = 5;
/** A refunded, cancelled or revoked order is owed no tickets, whenever the worker reaches it. */
const ISSUABLE: ReadonlySet<string> = new Set(['PAID', 'PARTIALLY_REFUNDED']);

/**
 * Issuing a ticket and the line on the order's timeline that says so are one transaction, so an
 * order can never show tickets it hasn't got, or hide tickets it has. The live signal goes out
 * after the commit, because a reader told to refresh before then would read the old rows.
 */
@Injectable()
export class TicketIssuer {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tickets: TicketsRepository,
    private readonly orders: OrdersRepository,
    private readonly live: LivePublisher,
  ) {}

  /**
   * Safe to repeat, because a ticket's item and position are unique. The order's status is checked
   * again under its lock, the one refunds, cancelling and revoking a guest take, so none of them
   * can land between the check and the insert: an order refunded before the worker reached it,
   * or a guest revoked while it ran, never gets a ticket that scans.
   */
  async issue(order: OrderRecord): Promise<void> {
    const { id: orderId, organizationId, eventId } = order;

    if (!ISSUABLE.has(order.status)) {
      return;
    }

    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const missing = missingTickets(order, await this.tickets.listForOrder(orderId));

      if (missing.length === 0) {
        return;
      }

      const isIssuable = await this.prisma.$transaction(async (transaction) => {
        const current = await this.orders.lock(transaction, organizationId, orderId);

        if (!current || !ISSUABLE.has(current.status)) {
          return false;
        }

        const count = await this.tickets.insert(transaction, order, missing);

        if (count > 0) {
          await this.orders.recordEvent(transaction, {
            order,
            type: 'TICKETS_ISSUED',
            data: { count: String(count) },
          });
          // Mela tells the buyer's accounts their tickets are there (decision 1050), once: a
          // retry that finds them issued inserts nothing and gets here no more.
          await writeBuyerPush(transaction, { kind: 'TICKETS_READY', orderId });
        }

        return true;
      });

      if (!isIssuable) {
        return;
      }

      this.live.publish(organizationId, { topic: 'orders', eventId });
    }

    throw new Error(`Could not issue every ticket for order ${orderId}`);
  }

  /** With the timeline, so a sent ticket reads as sent and a repeat of the job sends nothing. */
  async markAttendeeEmailed(
    order: OrderRecord,
    ids: string[],
    to: string,
    now: Date,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await this.tickets.markEmailed(transaction, ids, now);
      await this.orders.recordEvent(transaction, {
        order,
        type: 'ATTENDEE_EMAILED',
        data: { to, count: String(ids.length) },
      });
    });

    this.live.publish(order.organizationId, { topic: 'orders', eventId: order.eventId });
  }
}
