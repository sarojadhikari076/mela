import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';

import { OrdersRepository, type OrderRecord } from '../../orders/index.js';
import { missingTickets } from '../domain/order-tickets.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

const ATTEMPTS = 5;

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

  /** Safe to repeat, because a ticket's item and position are unique. */
  async issue(order: OrderRecord): Promise<void> {
    const { id: orderId, organizationId, eventId } = order;

    // Such as a guest revoked before the worker reached them.
    if (order.status === 'CANCELLED') {
      return;
    }

    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const missing = missingTickets(order, await this.tickets.listForOrder(orderId));

      if (missing.length === 0) {
        return;
      }

      await this.prisma.$transaction(async (transaction) => {
        const count = await this.tickets.insert(transaction, order, missing);

        if (count > 0) {
          await this.orders.recordEvent(transaction, {
            order,
            type: 'TICKETS_ISSUED',
            data: { count: String(count) },
          });
        }
      });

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
