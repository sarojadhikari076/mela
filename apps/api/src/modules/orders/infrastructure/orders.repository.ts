import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { PrismaService } from '../../../core/database/prisma.service.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';

export const ORDER_PAID_TOPIC = 'order.paid';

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

  async findCode(checkoutId: string): Promise<string | null> {
    const order = await this.prisma.order.findUnique({
      where: { checkoutId },
      select: { code: true },
    });

    return order?.code ?? null;
  }
}
