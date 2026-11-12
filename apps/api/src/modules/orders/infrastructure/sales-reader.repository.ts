import {
  SOLD_ORDER_KINDS,
  type AudienceMember,
  type ListAudienceQuery,
  type OrderStatus,
} from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { pageWindow } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { dayRange, startOfDay } from '../domain/sales-calendar.js';

/** A refunded or cancelled order isn't a sale, so every total leaves it out, as it does guests. */
const COUNTED_STATUSES = ['PAID', 'PARTIALLY_REFUNDED'] satisfies OrderStatus[];

/**
 * How the audience sorts, over one row per buyer and currency. Amounts in two currencies can't be
 * compared, so "spent" sorts by the organisation's main currency, the one with the most orders
 * (decision 431).
 */
function audienceOrder(sort: ListAudienceQuery['sort'], main: string): Prisma.Sql {
  switch (sort) {
    case 'lastOrderAt':
      return Prisma.sql`max(per.last_order_at)`;
    case 'spent':
      return Prisma.sql`coalesce(sum(per.spent) FILTER (WHERE per.currency = ${main}), 0)`;
    case 'orders':
      return Prisma.sql`sum(per.orders)`;
    case 'name':
      return Prisma.sql`min(per.last_name)`;
  }
}

/** What a partly refunded order still counts for. Refunds by amount touch no single line. */
const SOLD = Prisma.sql`(i.quantity - i.refunded_quantity)`;
const KEPT_REVENUE = Prisma.sql`((i.unit_price_minor * i.quantity - i.discount_minor) * (i.quantity - i.refunded_quantity) / i.quantity)`;
const GROSS = Prisma.sql`(o.total_minor - o.refunded_minor)`;
const NET = Prisma.sql`(o.total_minor - o.refunded_minor - o.platform_fee_minor + o.platform_fee_refunded_minor)`;

const RECENT_TICKET_ORDERS = 5;

const escapeLike = (word: string) => word.replace(/[\\%_]/g, '\\$&');

type DayRow = { day: string; orders: number; items: number; gross: bigint; net: bigint };
type EventRow = {
  eventId: string;
  currency: string;
  orders: number;
  items: number;
  gross: bigint;
  net: bigint;
};
type NamedEventRow = EventRow & { name: string };
type TicketRow = { ticketTypeId: string; name: string; sold: number; revenue: bigint };
type TicketTotalsRow = { orders: number; sold: number; revenue: bigint; lastSoldAt: Date | null };
type TicketDayRow = { day: string; sold: number };
type TicketOrderRow = {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  status: OrderStatus;
  paidAt: Date;
  quantity: number;
};
/** Who a buyer is, for grouping their orders: their email, or the number of one who gave none. */
const BUYER_KEY = Prisma.sql`CASE WHEN o.email <> '' THEN o.email ELSE o.phone END`;

type AudienceRow = Pick<AudienceMember, 'email' | 'phone' | 'name' | 'orders' | 'items'> & {
  /** One entry per currency, the organisation's main one first, as `jsonb_agg` builds it. */
  spent: unknown;
  lastOrderAt: Date;
};

/**
 * The figures an organiser reads: totals, tickets sold, days and buyers. They are worked out by the
 * database, so they stay fast with a lot of orders, and raw SQL has no tenant client to scope it, so
 * each query starts from `counted`.
 */
@Injectable()
export class SalesReaderRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly database: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /** Every currency the organisation (or an event manager's events) has sold in, most orders first. */
  async currencies(): Promise<string[]> {
    const rows = await this.database.$queryRaw<{ currency: string }[]>`
      SELECT o.currency FROM "order" o
      WHERE ${this.counted(null)}
      GROUP BY o.currency
      ORDER BY count(*) DESC, o.currency`;

    return rows.map(({ currency }) => currency);
  }

  /** `currency` narrows to one, which every total across events needs (decision 431). */
  private counted(eventId: string | null, currency: string | null = null): Prisma.Sql {
    const statuses = Prisma.join(COUNTED_STATUSES.map((status) => Prisma.sql`${status}`));
    const event = eventId === null ? Prisma.empty : Prisma.sql`AND o.event_id = ${eventId}::uuid`;
    const scope = this.tenant.eventScope;
    const assigned =
      scope === null
        ? Prisma.empty
        : scope.length === 0
          ? Prisma.sql`AND false`
          : Prisma.sql`AND o.event_id IN (${Prisma.join(scope.map((id) => Prisma.sql`${id}::uuid`))})`;

    const inCurrency = currency === null ? Prisma.empty : Prisma.sql`AND o.currency = ${currency}`;

    return Prisma.sql`o.organization_id = ${this.tenant.organizationId}::uuid
      AND o.kind IN ('SALE', 'BOX_OFFICE') AND o.status::text IN (${statuses}) ${event} ${assigned} ${inCurrency}`;
  }

  async sales(eventId: string | null, currency: string) {
    const [totals, tickets] = await Promise.all([
      this.prisma.client.order.aggregate({
        where: {
          ...(eventId !== null && { eventId }),
          currency,
          kind: { in: [...SOLD_ORDER_KINDS] },
          status: { in: COUNTED_STATUSES },
        },
        _count: { _all: true },
        _sum: {
          totalMinor: true,
          refundedMinor: true,
          platformFeeMinor: true,
          platformFeeRefundedMinor: true,
        },
      }),
      this.database.$queryRaw<TicketRow[]>`
        SELECT i.ticket_type_id AS "ticketTypeId",
               min(i.name_snapshot) AS name,
               sum(${SOLD})::int AS sold,
               sum(${KEPT_REVENUE})::bigint AS revenue
        FROM order_item i
        JOIN "order" o ON o.id = i.order_id
        WHERE ${this.counted(eventId, currency)}
        GROUP BY i.ticket_type_id
        ORDER BY revenue DESC`,
    ]);

    return { totals, tickets };
  }

  /** One ticket's share of an event, read from what was sold and never from stock (doc 04). */
  async ticketSales(eventId: string, ticketTypeId: string, timeZone: string, from: string) {
    const lines = Prisma.sql`order_item i
      JOIN "order" o ON o.id = i.order_id
      WHERE ${this.counted(eventId)} AND i.ticket_type_id = ${ticketTypeId}::uuid`;
    const day = Prisma.sql`(o.paid_at AT TIME ZONE ${timeZone})::date`;
    const [[totals], days, recent] = await Promise.all([
      this.database.$queryRaw<[TicketTotalsRow]>`
        SELECT count(DISTINCT o.id)::int AS orders,
               coalesce(sum(${SOLD}), 0)::int AS sold,
               coalesce(sum(${KEPT_REVENUE}), 0)::bigint AS revenue,
               max(o.paid_at) AS "lastSoldAt"
        FROM ${lines}`,
      this.database.$queryRaw<TicketDayRow[]>`
        SELECT to_char(${day}, 'YYYY-MM-DD') AS day, sum(${SOLD})::int AS sold
        FROM ${lines} AND o.paid_at >= ${startOfDay(from, timeZone)}
        GROUP BY 1`,
      this.database.$queryRaw<TicketOrderRow[]>`
        SELECT o.id, o.code, o.first_name AS "firstName", o.last_name AS "lastName",
               o.status::text AS status, o.paid_at AS "paidAt",
               sum(${SOLD})::int AS quantity
        FROM ${lines}
        GROUP BY o.id
        ORDER BY o.paid_at DESC, o.id DESC
        LIMIT ${RECENT_TICKET_ORDERS}`,
    ]);

    return { totals, days, recent };
  }

  /**
   * Days with no sales aren't here, so the caller fills them in. The range is two instants on
   * `paid_at`, which its indexes serve; the local day is worked out only to group what they find.
   */
  days(
    eventId: string | null,
    timeZone: string,
    from: string | null,
    to: string | null,
    currency: string,
  ) {
    const day = Prisma.sql`(o.paid_at AT TIME ZONE ${timeZone})::date`;
    const paidAt = dayRange(from ?? undefined, to ?? undefined, timeZone);
    const since = paidAt?.gte ? Prisma.sql`AND o.paid_at >= ${paidAt.gte}` : Prisma.empty;
    const until = paidAt?.lt ? Prisma.sql`AND o.paid_at < ${paidAt.lt}` : Prisma.empty;

    return this.database.$queryRaw<DayRow[]>`
      SELECT to_char(${day}, 'YYYY-MM-DD') AS day,
             count(*)::int AS orders,
             coalesce(sum(lines.quantity), 0)::int AS items,
             coalesce(sum(${GROSS}), 0)::bigint AS gross,
             coalesce(sum(${NET}), 0)::bigint AS net
      FROM "order" o
      CROSS JOIN LATERAL (
        SELECT coalesce(sum(quantity - refunded_quantity), 0) AS quantity FROM order_item WHERE order_id = o.id
      ) lines
      WHERE ${this.counted(eventId, currency)} ${since} ${until}
      GROUP BY 1
      ORDER BY 1`;
  }

  byEvent() {
    return this.database.$queryRaw<EventRow[]>`
      SELECT o.event_id AS "eventId",
             o.currency,
             count(*)::int AS orders,
             coalesce(sum(lines.quantity), 0)::int AS items,
             coalesce(sum(${GROSS}), 0)::bigint AS gross,
             coalesce(sum(${NET}), 0)::bigint AS net
      FROM "order" o
      CROSS JOIN LATERAL (
        SELECT coalesce(sum(quantity - refunded_quantity), 0) AS quantity FROM order_item WHERE order_id = o.id
      ) lines
      WHERE ${this.counted(null)}
      GROUP BY o.event_id, o.currency`;
  }

  /** The Finance download. The event's name is read in the same query, as the order export does. */
  byEventWithNames() {
    return this.database.$queryRaw<NamedEventRow[]>`
      SELECT o.event_id AS "eventId",
             e.name,
             o.currency,
             count(*)::int AS orders,
             coalesce(sum(lines.quantity), 0)::int AS items,
             coalesce(sum(${GROSS}), 0)::bigint AS gross,
             coalesce(sum(${NET}), 0)::bigint AS net
      FROM "order" o
      JOIN event e ON e.id = o.event_id AND e.organization_id = o.organization_id
      CROSS JOIN LATERAL (
        SELECT coalesce(sum(quantity - refunded_quantity), 0) AS quantity FROM order_item WHERE order_id = o.id
      ) lines
      WHERE ${this.counted(null)}
      GROUP BY o.event_id, e.name, o.currency
      ORDER BY e.name, o.event_id`;
  }

  /**
   * One row per buyer, because guests have no account to group by: by email address, or by the
   * number of a buyer who chose SMS and gave none (decision 448).
   */
  async audience({ q, sort, dir, ...page }: ListAudienceQuery, main: string) {
    const words = q?.split(/\s+/).filter(Boolean) ?? [];
    const matches = words.map((word) => {
      const pattern = `%${escapeLike(word)}%`;

      return Prisma.sql`(o.email ILIKE ${pattern} OR o.phone ILIKE ${pattern} OR o.first_name ILIKE ${pattern} OR o.last_name ILIKE ${pattern})`;
    });
    const search =
      matches.length === 0 ? Prisma.empty : Prisma.sql`AND ${Prisma.join(matches, ' AND ')}`;
    const direction = Prisma.raw(dir === 'asc' ? 'ASC' : 'DESC');
    const { skip, take } = pageWindow(page);
    const [rows, [count]] = await Promise.all([
      this.database.$queryRaw<AudienceRow[]>`
        WITH per AS (
          SELECT ${BUYER_KEY} AS buyer,
                 max(o.email) AS email,
                 (array_agg(o.phone ORDER BY o.paid_at DESC))[1] AS phone,
                 o.currency,
                 (array_agg(o.first_name || ' ' || o.last_name ORDER BY o.paid_at DESC))[1] AS name,
                 min(o.last_name) AS last_name,
                 count(*)::int AS orders,
                 coalesce(sum(lines.quantity), 0)::int AS items,
                 coalesce(sum(${GROSS}), 0)::bigint AS spent,
                 max(o.paid_at) AS last_order_at
          FROM "order" o
          CROSS JOIN LATERAL (
            SELECT coalesce(sum(quantity - refunded_quantity), 0) AS quantity FROM order_item WHERE order_id = o.id
          ) lines
          WHERE ${this.counted(null)} ${search}
          GROUP BY ${BUYER_KEY}, o.currency
        )
        SELECT max(per.email) AS email,
               (array_agg(per.phone ORDER BY per.last_order_at DESC))[1] AS phone,
               (array_agg(per.name ORDER BY per.last_order_at DESC))[1] AS name,
               sum(per.orders)::int AS orders,
               sum(per.items)::int AS items,
               jsonb_agg(
                 jsonb_build_object('amountMinor', per.spent, 'currency', per.currency)
                 ORDER BY per.currency = ${main} DESC, per.orders DESC, per.currency
               ) AS spent,
               max(per.last_order_at) AS "lastOrderAt"
        FROM per
        GROUP BY per.buyer
        ORDER BY ${audienceOrder(sort, main)} ${direction}, per.buyer ASC
        LIMIT ${take} OFFSET ${skip}`,
      this.database.$queryRaw<[{ total: number }]>`
        SELECT count(DISTINCT ${BUYER_KEY})::int AS total
        FROM "order" o
        WHERE ${this.counted(null)} ${search}`,
    ]);

    return { rows, total: count.total };
  }
}
