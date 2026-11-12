import type { OrderDetail, UpdateOrderBuyer } from '@mela/contracts';
import { isUuid } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import {
  OrderContactRequiredError,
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
    private readonly tenantPrisma: TenantPrismaService,
    private readonly live: LivePublisher,
  ) {}

  /**
   * A non-UUID must not become "any order in this organisation". Prisma drops an `undefined`
   * filter, so `id: isUuid(id) ? id : undefined` would collapse the `where` to the organisation
   * alone and `findFirst` would answer with an arbitrary order — enough to resend someone else's
   * tickets or rewrite their buyer details. `strictUndefinedChecks` is still a Prisma preview
   * flag, so the guard belongs here rather than in the query.
   *
   * Read through the tenant client, which adds the event scope as well as the organisation, so an
   * event manager reaches only the orders of events they are assigned to (doc 03).
   */
  private async find(id: string) {
    return isUuid(id) ? this.tenantPrisma.client.order.findFirst({ where: { id } }) : null;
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
    // A new number was never proved, so nothing is texted to it (decision 448).
    const isPhoneKept = changes.phone === order.phone;
    const proof = isPhoneKept ? {} : { phoneChannel: null, phoneVerifiedAt: null };

    if (changes.email === '' && order.kind === 'SALE' && !(isPhoneKept && order.phoneVerifiedAt)) {
      throw new OrderContactRequiredError();
    }

    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.order.updateMany({
        where: { id: order.id, organizationId: order.organizationId, version },
        data: { ...changes, ...proof, version: { increment: 1 } },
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
