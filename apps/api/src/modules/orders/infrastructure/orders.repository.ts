import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { PrismaService } from '../../../core/database/prisma.service.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';

export const ORDER_PAID_TOPIC = 'order.paid';

const WITH_ITEMS = { items: { orderBy: { id: 'asc' } } } as const;

export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof WITH_ITEMS }>;

export type NewOrder = Prisma.OrderUncheckedCreateInput & {
  items: Omit<Prisma.OrderItemCreateManyInput, 'orderId'>[];
};

@Injectable()
export class OrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Inside a purchase's transaction, so sold capacity and its order can't disagree. */
  async create(
    transaction: Prisma.TransactionClient,
    { items, ...order }: NewOrder,
  ): Promise<void> {
    const { id } = await transaction.order.create({ data: order });

    await transaction.orderItem.createMany({
      data: items.map((item) => ({ ...item, orderId: id })),
    });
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

  async markEmailed(id: string, now: Date): Promise<void> {
    await this.prisma.order.updateMany({ where: { id }, data: { emailSentAt: now } });
  }
}
