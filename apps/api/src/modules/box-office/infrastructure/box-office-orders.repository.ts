import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/** One seller's takings paid one way, as the report adds them. */
export type TakingsRow = {
  soldById: string | null;
  name: string | null;
  doorPayment: string;
  orders: number;
  tickets: number;
  totalMinor: number;
  feeOwedMinor: number;
};

type TakingsArgs = {
  organizationId: string;
  eventId: string;
  currency: string;
  soldById: string | null;
};

/**
 * Reading box office orders back (decision 456). Writes go through `OrdersRepository`, as every
 * other order's do.
 */
@Injectable()
export class BoxOfficeOrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The sale a device's key already made, if any, so a retry gets it back, with what it sold and
   * how it was paid, so a key spent on another request is told apart (decision 1057).
   */
  findByKey(organizationId: string, key: string) {
    return this.prisma.order.findFirst({
      where: { organizationId, boxOfficeKey: key },
      select: {
        id: true,
        eventId: true,
        doorPayment: true,
        items: { select: { ticketTypeId: true, quantity: true } },
      },
    });
  }

  /**
   * Each seller's takings by how they were paid, in one statement: what is still the organiser's
   * after refunds, the tickets in it, and Mela's fee not yet settled. Cancelled orders are out,
   * because their money went back by hand. `soldById` narrows it to one seller.
   */
  takings({ organizationId, eventId, currency, soldById }: TakingsArgs): Promise<TakingsRow[]> {
    const seller =
      soldById === null ? Prisma.empty : Prisma.sql`AND o.sold_by_id = ${soldById}::uuid`;

    return this.prisma.$queryRaw<TakingsRow[]>`
      SELECT o.sold_by_id::text AS "soldById", u.name, o.door_payment AS "doorPayment",
        count(*)::int AS orders,
        coalesce(sum(items.quantity), 0)::int AS tickets,
        coalesce(sum(o.total_minor - o.refunded_minor), 0)::int AS "totalMinor",
        coalesce(sum(o.platform_fee_minor) FILTER (WHERE o.fee_settled_at IS NULL), 0)::int
          AS "feeOwedMinor"
      FROM "order" o
      LEFT JOIN "user" u ON u.id = o.sold_by_id
      LEFT JOIN LATERAL (
        SELECT sum(quantity) AS quantity FROM order_item WHERE order_id = o.id
      ) items ON true
      WHERE o.organization_id = ${organizationId}::uuid AND o.event_id = ${eventId}::uuid
        AND o.kind = 'BOX_OFFICE' AND o.currency = ${currency}
        AND o.status IN ('PAID', 'PARTIALLY_REFUNDED') ${seller}
      GROUP BY o.sold_by_id, u.name, o.door_payment
      ORDER BY u.name NULLS LAST, o.door_payment
    `;
  }
}
