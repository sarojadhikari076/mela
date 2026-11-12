import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';

import { OrdersRepository, type OrderRecord } from '../infrastructure/orders.repository.js';

/**
 * Recording that an email about an order went out. The column and the timeline entry are one
 * transaction, so the order can never say an email went that didn't, or hide one that did. The
 * live signal follows the commit, because a reader told to refresh before then reads the old row.
 */
@Injectable()
export class OrderTimeline {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersRepository,
    private readonly live: LivePublisher,
  ) {}

  /** Only the first caller records it, so a second worker can't add a second timeline entry. */
  async markReminded(order: OrderRecord, now: Date): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      if (!(await this.orders.markReminded(transaction, order.id, now))) {
        return;
      }

      await this.orders.recordEvent(transaction, {
        order,
        type: 'REMINDER_EMAILED',
        data: { to: order.email },
      });
    });
  }

  /** After the send, because the timeline says only what really went, and to which address. */
  async markCancelEmailed(order: OrderRecord, now: Date): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await this.orders.markCancelEmailed(transaction, order.id, now);
      await this.orders.recordEvent(transaction, {
        order,
        type: 'CANCELLATION_EMAILED',
        data: { to: order.email },
      });
    });

    this.publish(order);
  }

  async markEmailed(order: OrderRecord, now: Date): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await this.orders.markEmailed(transaction, order.id, now);
      await this.orders.recordEvent(transaction, {
        order,
        type: 'TICKETS_EMAILED',
        data: { to: order.email },
      });
    });

    this.publish(order);
  }

  /**
   * A paid message about the order's tickets, sent or refused (decision 448). Only the outcome is
   * written: the message's own row holds what it cost.
   */
  async markTexted(order: OrderRecord, isSent: boolean): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await this.orders.recordEvent(transaction, {
        order,
        type: isSent ? 'TICKETS_TEXTED' : 'TICKETS_TEXT_FAILED',
        data: { to: order.phone },
      });
    });

    this.publish(order);
  }

  private publish({ organizationId, eventId }: OrderRecord): void {
    this.live.publish(organizationId, { topic: 'orders', eventId });
  }
}
