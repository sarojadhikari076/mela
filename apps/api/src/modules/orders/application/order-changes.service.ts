import { Injectable } from '@nestjs/common';
import type { OrderDetail, UpdateOrderBuyer } from '@ticketpulse/contracts';
import { isUuid } from '@ticketpulse/contracts';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import {
  OrderHasNoTicketsError,
  OrderNotFoundError,
  OrderVersionConflictError,
} from '../domain/order-errors.js';
import { ORDER_EMAIL_REQUESTED_TOPIC } from '../domain/order-topics.js';
import { OrdersRepository } from '../infrastructure/orders.repository.js';

import { OrdersService } from './orders.service.js';

const SENDABLE = ['PAID', 'PARTIALLY_REFUNDED'];

/** An organiser looking after a buyer. Refunds and cancelling have their own module. */
@Injectable()
export class OrderChangesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly repository: OrdersRepository,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly live: LivePublisher,
  ) {}

  private find(id: string) {
    return this.prisma.order.findFirst({
      where: {
        id: isUuid(id) ? id : undefined,
        organizationId: this.tenant.organizationId,
      },
    });
  }

  /** Records which fields changed and never their values, which are in the order. */
  async updateBuyer(id: string, version: number, changes: UpdateOrderBuyer): Promise<OrderDetail> {
    const order = await this.find(id);

    if (!order) {
      throw new OrderNotFoundError();
    }

    const changed = Object.entries(changes)
      .filter(([field, value]) => order[field as keyof UpdateOrderBuyer] !== value)
      .map(([field]) => field);

    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.order.updateMany({
        where: { id: order.id, organizationId: order.organizationId, version },
        data: { ...changes, version: { increment: 1 } },
      });

      if (count === 0) {
        throw new OrderVersionConflictError();
      }

      if (changed.length > 0) {
        await this.audit.record(transaction, {
          organizationId: order.organizationId,
          action: 'ORDER_BUYER_CHANGED',
          targetId: order.id,
          targetLabel: order.code,
          after: { fields: changed.join(', ') },
        });
        await this.repository.recordEvent(transaction, {
          order,
          type: 'BUYER_CHANGED',
          data: { fields: changed.join(', ') },
        });
      }
    });

    this.live.publish(order.organizationId, { topic: 'orders', eventId: order.eventId });

    return this.orders.find(order.id);
  }

  async resendEmail(id: string): Promise<void> {
    const order = await this.find(id);

    if (!order) {
      throw new OrderNotFoundError();
    }

    if (!SENDABLE.includes(order.status)) {
      throw new OrderHasNoTicketsError();
    }

    await this.prisma.$transaction(async (transaction) => {
      await writeOutboxEvent(transaction, ORDER_EMAIL_REQUESTED_TOPIC, { orderId: order.id });
      await this.audit.record(transaction, {
        organizationId: order.organizationId,
        action: 'ORDER_EMAIL_RESENT',
        targetId: order.id,
        targetLabel: order.code,
      });
      await this.repository.recordEvent(transaction, { order, type: 'TICKETS_RESEND_REQUESTED' });
    });

    this.live.publish(order.organizationId, { topic: 'orders', eventId: order.eventId });
  }
}
