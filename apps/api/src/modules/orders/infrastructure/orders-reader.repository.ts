import { Injectable } from '@nestjs/common';
import type { ListOrdersQuery } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';

const WITH_ITEMS = { items: { orderBy: { id: 'asc' } } } as const;
const WITH_DETAIL = {
  items: { orderBy: { id: 'asc' } },
  tickets: { orderBy: [{ orderItemId: 'asc' }, { position: 'asc' }] },
} satisfies Prisma.OrderInclude;
type OrderDetailRecord = Prisma.OrderGetPayload<{ include: typeof WITH_DETAIL }>;

const SEARCHED_FIELDS = ['code', 'email', 'firstName', 'lastName'] as const;

function searchFor(q: string | undefined): Prisma.OrderWhereInput {
  const words = q?.split(/\s+/).filter(Boolean) ?? [];

  return {
    AND: words.map((word) => ({
      OR: SEARCHED_FIELDS.map((field) => ({
        [field]: { contains: word, mode: 'insensitive' as const },
      })),
    })),
  };
}

/** Everything an organiser reads, always through the tenant client. */
@Injectable()
export class OrdersReaderRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  list(eventId: string, { limit, cursor, q }: ListOrdersQuery) {
    return this.prisma.client.order.findMany({
      where: { eventId, ...searchFor(q) },
      include: WITH_ITEMS,
      orderBy: [{ paidAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
  }

  find(eventId: string, id: string): Promise<OrderDetailRecord | null> {
    return this.prisma.client.order.findFirst({ where: { id, eventId }, include: WITH_DETAIL });
  }

  /** Reached through the order, so an item is only ever counted for its own organisation. */
  async sales(eventId: string | null) {
    const scope = eventId === null ? {} : { eventId };
    const [totals, orders] = await Promise.all([
      this.prisma.client.order.aggregate({
        where: scope,
        _count: { _all: true },
        _sum: { totalMinor: true, platformFeeMinor: true },
      }),
      this.prisma.client.order.findMany({
        where: scope,
        select: {
          items: {
            select: {
              ticketTypeId: true,
              nameSnapshot: true,
              quantity: true,
              unitPriceMinor: true,
              discountMinor: true,
            },
          },
        },
      }),
    ]);

    return { totals, items: orders.flatMap(({ items }) => items) };
  }
}
