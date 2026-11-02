import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { PrismaService } from '../../../core/database/prisma.service.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';

export const ORDER_PAID_TOPIC = 'order.paid';
export const ORDER_EMAIL_REQUESTED_TOPIC = 'order.email_requested';

const WITH_ITEMS = { items: { orderBy: { id: 'asc' } } } as const;

export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof WITH_ITEMS }>;

type NewAnswer = { question: string; answer: string; isSensitive: boolean };

export type NewOrder = Prisma.OrderUncheckedCreateInput & {
  items: (Omit<Prisma.OrderItemCreateManyInput, 'orderId'> & { answers: NewAnswer[] })[];
  /** Whole-order questions. */
  answers: NewAnswer[];
};

@Injectable()
export class OrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Inside a purchase's transaction, so sold capacity and its order can't disagree. */
  async create(
    transaction: Prisma.TransactionClient,
    { items, answers, ...order }: NewOrder,
  ): Promise<void> {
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
    await writeOutboxEvent(transaction, ORDER_PAID_TOPIC, { orderId: id });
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
        tickets: { orderBy: [{ orderItemId: 'asc' }, { position: 'asc' }] },
        refunds: { where: { status: 'PENDING' } },
      },
    });
  }

  async markCancelEmailed(id: string, now: Date): Promise<void> {
    await this.prisma.order.updateMany({ where: { id }, data: { cancelEmailSentAt: now } });
  }

  async markEmailed(id: string, now: Date): Promise<void> {
    await this.prisma.order.updateMany({ where: { id }, data: { emailSentAt: now } });
  }
}
