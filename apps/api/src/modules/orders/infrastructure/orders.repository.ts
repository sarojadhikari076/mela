import { Injectable } from '@nestjs/common';
import type { OrderEventType } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { LivePublisher } from '../../../core/live/live.publisher.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';
import { Clock } from '../../../core/time/clock.js';

export const ORDER_PAID_TOPIC = 'order.paid';
export const ORDER_EMAIL_REQUESTED_TOPIC = 'order.email_requested';
export const ATTENDEE_EMAIL_REQUESTED_TOPIC = 'order.attendee_email_requested';

const BUYER_ORDERS_LIMIT = 100;
const WITH_ITEMS = { items: { orderBy: { id: 'asc' } } } as const;

export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof WITH_ITEMS }>;

type NewAnswer = { question: string; answer: string; isSensitive: boolean };

export type NewOrder = Prisma.OrderUncheckedCreateInput & {
  items: (Omit<Prisma.OrderItemCreateManyInput, 'orderId'> & { answers: NewAnswer[] })[];
  /** Whole-order questions. */
  answers: NewAnswer[];
};

type TimelineClient = Pick<Prisma.TransactionClient, 'orderEvent'>;
type TimelineEntry = {
  order: { id: string; organizationId: string };
  type: OrderEventType;
  data?: Record<string, string>;
  /** Whoever is acting now, unless someone outside the team is. */
  actorName?: string;
};

@Injectable()
export class OrdersRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
  ) {}

  /** Takes the caller's transaction, so the timeline can't disagree with the change. */
  async recordEvent(
    client: TimelineClient,
    { order, type, data = {}, actorName = this.audit.actorName }: TimelineEntry,
  ): Promise<void> {
    await client.orderEvent.create({
      data: {
        organizationId: order.organizationId,
        orderId: order.id,
        type,
        data,
        actorName,
        occurredAt: this.clock.now(),
      },
    });
  }

  /** Inside a purchase's transaction, so sold capacity and its order can't disagree. */
  async create(
    transaction: Prisma.TransactionClient,
    { items, answers, ...order }: NewOrder,
  ): Promise<string> {
    const { id, organizationId, eventId } = await transaction.order.create({ data: order });
    const rows: Prisma.OrderAnswerCreateManyInput[] = answers.map((answer) => ({
      ...answer,
      organizationId,
      eventId,
      orderId: id,
    }));

    // One at a time, because each answer needs the id of the item it belongs to.
    for (const { answers: itemAnswers, ...item } of items) {
      const { id: orderItemId } = await transaction.orderItem.create({
        data: { ...item, orderId: id },
      });

      rows.push(
        ...itemAnswers.map((answer) => ({
          ...answer,
          organizationId,
          eventId,
          orderId: id,
          orderItemId,
        })),
      );
    }

    await transaction.orderAnswer.createMany({ data: rows });
    // A guest is added by the team member acting, not placed by the guest.
    await this.recordEvent(
      transaction,
      order.kind === 'GUEST'
        ? {
            order: { id, organizationId },
            type: 'GUEST_ADDED',
            data: { quantity: String(items.reduce((sum, { quantity }) => sum + quantity, 0)) },
          }
        : {
            order: { id, organizationId },
            type: 'ORDER_PLACED',
            actorName: `${order.firstName} ${order.lastName}`,
            data: {
              totalMinor: String(order.totalMinor),
              ...(order.promoCode && { promoCode: order.promoCode }),
            },
          },
    );
    await writeOutboxEvent(transaction, ORDER_PAID_TOPIC, { orderId: id });

    return id;
  }

  findByCheckout(checkoutId: string): Promise<{ id: string; code: string } | null> {
    return this.prisma.order.findUnique({
      where: { checkoutId },
      select: { id: true, code: true },
    });
  }

  find(id: string) {
    return this.prisma.order.findUnique({ where: { id }, include: WITH_ITEMS });
  }

  findByCode(code: string) {
    return this.prisma.order.findUnique({ where: { code }, include: WITH_ITEMS });
  }

  /** For a buyer who has proved their address, so it crosses organisations as they do. */
  async hasBuyer(email: string): Promise<boolean> {
    return (await this.prisma.order.count({ where: { email }, take: 1 })) > 0;
  }

  listForBuyer(email: string) {
    return this.prisma.order.findMany({
      where: { email },
      include: {
        event: {
          select: {
            name: true,
            timezone: true,
            venueName: true,
            city: true,
            occurrences: { select: { startsAt: true }, orderBy: { startsAt: 'asc' }, take: 1 },
          },
        },
      },
      orderBy: { paidAt: 'desc' },
      take: BUYER_ORDERS_LIMIT,
    });
  }

  /** From the worker, which runs for every tenant. Doc 09 keeps these until the event is over. */
  async deleteSensitiveAnswers(endedBefore: Date): Promise<number> {
    return this.prisma.$executeRaw`
      DELETE FROM order_answer answer
      WHERE answer.is_sensitive
        AND NOT EXISTS (
          SELECT 1 FROM occurrence
          WHERE occurrence.event_id = answer.event_id
            AND occurrence.ends_at >= ${endedBefore}
        )
    `;
  }

  /** Locks the order, so refunds and cancelling happen one at a time. Null if it's another's. */
  async lock(transaction: Prisma.TransactionClient, organizationId: string, id: string) {
    await transaction.$queryRaw`
      SELECT 1 FROM "order"
      WHERE id = ${id}::uuid AND organization_id = ${organizationId}::uuid
      FOR UPDATE
    `;

    return transaction.order.findFirst({
      where: { id, organizationId },
      include: {
        ...WITH_ITEMS,
        tickets: {
          orderBy: [{ orderItemId: 'asc' }, { position: 'asc' }],
          include: { scans: { where: { result: 'ADMITTED', voidedAt: null } } },
        },
        refunds: { where: { status: 'PENDING' } },
      },
    });
  }

  /**
   * Orders on one event still owed their reminder: ones with tickets that work, whose buyer
   * expects email, and that weren't bought so recently that the confirmation is still fresh.
   */
  listDueReminder(eventId: string, paidBefore: Date, limit: number) {
    return this.prisma.order.findMany({
      where: {
        eventId,
        status: { in: ['PAID', 'PARTIALLY_REFUNDED'] },
        reminderSentAt: null,
        sendEmail: true,
        email: { not: '' },
        paidAt: { lt: paidBefore },
      },
      orderBy: { id: 'asc' },
      take: limit,
      include: WITH_ITEMS,
    });
  }

  /** Only the first caller records it, so a second worker can't add a second timeline entry. */
  async markReminded(order: OrderRecord, now: Date): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.order.updateMany({
        where: { id: order.id, reminderSentAt: null },
        data: { reminderSentAt: now },
      });

      if (count > 0) {
        await this.recordEvent(transaction, {
          order,
          type: 'REMINDER_EMAILED',
          data: { to: order.email },
        });
      }
    });
  }

  /** After the send, because the timeline says only what really went, and to which address. */
  async markCancelEmailed(order: OrderRecord, now: Date): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.order.updateMany({
        where: { id: order.id },
        data: { cancelEmailSentAt: now },
      });
      await this.recordEvent(transaction, {
        order,
        type: 'CANCELLATION_EMAILED',
        data: { to: order.email },
      });
    });

    this.live.publish(order.organizationId, { topic: 'orders', eventId: order.eventId });
  }

  async markEmailed(order: OrderRecord, now: Date): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.order.updateMany({ where: { id: order.id }, data: { emailSentAt: now } });
      await this.recordEvent(transaction, {
        order,
        type: 'TICKETS_EMAILED',
        data: { to: order.email },
      });
    });

    this.live.publish(order.organizationId, { topic: 'orders', eventId: order.eventId });
  }
}
