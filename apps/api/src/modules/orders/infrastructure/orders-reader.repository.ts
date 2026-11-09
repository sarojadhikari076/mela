import type {
  AudienceMember,
  ExportOrdersQuery,
  ListAttendeesQuery,
  ListAudienceQuery,
  ListOrdersQuery,
  ListOrganizationOrdersQuery,
  OrderStatus,
} from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { everyWord, pageWindow } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { dayRange } from '../domain/sales-calendar.js';

const WITH_ITEMS = {
  items: { orderBy: { id: 'asc' } },
  event: { select: { name: true, timezone: true } },
} satisfies Prisma.OrderInclude;
/** Far past any real order. Only someone downloading its PDF over and over could reach it. */
const TIMELINE_LIMIT = 200;
const WITH_DETAIL = {
  ...WITH_ITEMS,
  tickets: {
    orderBy: [{ orderItemId: 'asc' }, { position: 'asc' }],
    include: { scans: { where: { result: 'ADMITTED', voidedAt: null }, take: 1 } },
  },
  // Only `sensitiveAnswers` reads the rest, so a role check can't be forgotten on this path.
  answers: { where: { isSensitive: false }, orderBy: { id: 'asc' } },
  refunds: { orderBy: { id: 'desc' } },
  timeline: { orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }], take: TIMELINE_LIMIT },
} satisfies Prisma.OrderInclude;

const WITH_BUYER = {
  order: { select: { code: true, firstName: true, lastName: true, email: true, kind: true } },
} satisfies Prisma.IssuedTicketInclude;

const SEARCHED_FIELDS = ['code', 'email', 'firstName', 'lastName'] as const;
const EXPORT_LIMIT = 50_000;

/** A refunded or cancelled order isn't a sale, so every total leaves it out, as it does guests. */
const COUNTED_STATUSES = ['PAID', 'PARTIALLY_REFUNDED'] satisfies OrderStatus[];

function orderBy({ sort, dir }: ListOrdersQuery): Prisma.OrderOrderByWithRelationInput[] {
  const columns: Record<ListOrdersQuery['sort'], Prisma.OrderOrderByWithRelationInput[]> = {
    paidAt: [{ paidAt: dir }],
    total: [{ totalMinor: dir }],
    code: [{ code: dir }],
    buyer: [{ lastName: dir }, { firstName: dir }],
  };

  // Ties need a stable order, or a row can appear on two pages.
  return [...columns[sort], { id: dir }];
}

const AUDIENCE_ORDER: Record<ListAudienceQuery['sort'], Prisma.Sql> = {
  lastOrderAt: Prisma.sql`max(o.paid_at)`,
  spent: Prisma.sql`sum(o.total_minor - o.refunded_minor)`,
  orders: Prisma.sql`count(*)`,
  name: Prisma.sql`min(o.last_name)`,
};

/** What a partly refunded order still counts for. Refunds by amount touch no single line. */
const SOLD = Prisma.sql`(i.quantity - i.refunded_quantity)`;
const KEPT_REVENUE = Prisma.sql`((i.unit_price_minor * i.quantity - i.discount_minor) * (i.quantity - i.refunded_quantity) / i.quantity)`;
const GROSS = Prisma.sql`(o.total_minor - o.refunded_minor)`;
const NET = Prisma.sql`(o.total_minor - o.refunded_minor - o.platform_fee_minor + o.platform_fee_refunded_minor)`;

const RECENT_TICKET_ORDERS = 5;

const escapeLike = (word: string) => word.replace(/[\\%_]/g, '\\$&');

type DayRow = { day: string; orders: number; items: number; gross: bigint; net: bigint };
type EventRow = { eventId: string; orders: number; items: number; gross: bigint; net: bigint };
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
type AudienceRow = Pick<AudienceMember, 'email' | 'name' | 'orders' | 'items'> & {
  spent: bigint;
  lastOrderAt: Date;
};

/**
 * Everything an organiser reads. Filtered reads go through the tenant client. Totals are worked out
 * by the database, so they stay fast with a lot of orders, and raw SQL has no tenant client to
 * scope it, so each query starts from `counted`.
 */
@Injectable()
export class OrdersReaderRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly database: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  sensitiveAnswers(orderId: string) {
    return this.prisma.client.orderAnswer.findMany({
      where: { orderId, isSensitive: true },
      orderBy: { id: 'asc' },
    });
  }

  /**
   * The day range is turned into instants here rather than compared in SQL, because this read
   * goes through the tenant client -- `(paid_at AT TIME ZONE ...)::date`, which the sales
   * queries below use, needs raw SQL, and raw SQL has no tenant scoping. Two bounds on an
   * indexed column are also the faster of the two.
   */
  async list(query: ListOrganizationOrdersQuery, timeZone: string) {
    const paidAt = dayRange(query.from, query.to, timeZone);
    const where: Prisma.OrderWhereInput = {
      kind: 'SALE',
      ...(query.eventId && { eventId: query.eventId }),
      ...(query.status && { status: query.status }),
      ...(paidAt && { paidAt }),
      AND: everyWord(query.q, SEARCHED_FIELDS),
    };
    const [rows, total] = await Promise.all([
      this.prisma.client.order.findMany({
        where,
        include: WITH_ITEMS,
        orderBy: orderBy(query),
        ...pageWindow(query),
      }),
      this.prisma.client.order.count({ where }),
    ]);

    return { rows, total };
  }

  find(id: string) {
    return this.prisma.client.order.findFirst({ where: { id }, include: WITH_DETAIL });
  }

  listForExport(query: ExportOrdersQuery, timeZone: string) {
    const paidAt = dayRange(query.from, query.to, timeZone);

    return this.prisma.client.order.findMany({
      where: {
        kind: 'SALE',
        ...(query.eventId && { eventId: query.eventId }),
        ...(query.status && { status: query.status }),
        ...(paidAt && { paidAt }),
        AND: everyWord(query.q, SEARCHED_FIELDS),
      },
      include: WITH_ITEMS,
      orderBy: [{ paidAt: 'desc' }, { id: 'desc' }],
      take: EXPORT_LIMIT,
    });
  }

  private attendeesWhere(eventId: string, q: string | undefined): Prisma.IssuedTicketWhereInput {
    const words = q?.split(/\s+/).filter(Boolean) ?? [];

    return {
      eventId,
      AND: words.map((word) => ({
        OR: [
          { manualCode: { contains: word, mode: 'insensitive' as const } },
          { attendeeName: { contains: word, mode: 'insensitive' as const } },
          { attendeeEmail: { contains: word, mode: 'insensitive' as const } },
          { order: { OR: everyWord(word, SEARCHED_FIELDS).flatMap(({ OR }) => OR) } },
        ],
      })),
    };
  }

  async attendees(eventId: string, query: ListAttendeesQuery) {
    const where = this.attendeesWhere(eventId, query.q);
    const [rows, total] = await Promise.all([
      this.prisma.client.issuedTicket.findMany({
        where,
        include: WITH_BUYER,
        orderBy: { id: 'asc' },
        ...pageWindow(query),
      }),
      this.prisma.client.issuedTicket.count({ where }),
    ]);

    return { rows, total };
  }

  attendeesForExport(eventId: string) {
    return this.prisma.client.issuedTicket.findMany({
      where: { eventId },
      include: WITH_BUYER,
      orderBy: { id: 'asc' },
      take: EXPORT_LIMIT,
    });
  }

  /**
   * Raw SQL skips the tenant client, so this repeats its two limits: the organisation, and the
   * events the member is assigned to, for event managers and door staff.
   */
  private counted(eventId: string | null): Prisma.Sql {
    const statuses = Prisma.join(COUNTED_STATUSES.map((status) => Prisma.sql`${status}`));
    const event = eventId === null ? Prisma.empty : Prisma.sql`AND o.event_id = ${eventId}::uuid`;
    const scope = this.tenant.eventScope;
    const assigned =
      scope === null
        ? Prisma.empty
        : scope.length === 0
          ? Prisma.sql`AND false`
          : Prisma.sql`AND o.event_id IN (${Prisma.join(scope.map((id) => Prisma.sql`${id}::uuid`))})`;

    return Prisma.sql`o.organization_id = ${this.tenant.organizationId}::uuid
      AND o.kind = 'SALE' AND o.status::text IN (${statuses}) ${event} ${assigned}`;
  }

  async sales(eventId: string | null) {
    const [totals, tickets] = await Promise.all([
      this.prisma.client.order.aggregate({
        where: {
          ...(eventId !== null && { eventId }),
          kind: 'SALE',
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
        WHERE ${this.counted(eventId)}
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
        FROM ${lines} AND ${day} >= ${from}::date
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

  /** Days with no sales aren't here, so the caller fills them in. */
  days(eventId: string | null, timeZone: string, from: string | null, to: string | null) {
    const day = Prisma.sql`(o.paid_at AT TIME ZONE ${timeZone})::date`;
    const since = from === null ? Prisma.empty : Prisma.sql`AND ${day} >= ${from}::date`;
    const until = to === null ? Prisma.empty : Prisma.sql`AND ${day} <= ${to}::date`;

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
      WHERE ${this.counted(eventId)} ${since} ${until}
      GROUP BY 1
      ORDER BY 1`;
  }

  byEvent() {
    return this.database.$queryRaw<EventRow[]>`
      SELECT o.event_id AS "eventId",
             count(*)::int AS orders,
             coalesce(sum(lines.quantity), 0)::int AS items,
             coalesce(sum(${GROSS}), 0)::bigint AS gross,
             coalesce(sum(${NET}), 0)::bigint AS net
      FROM "order" o
      CROSS JOIN LATERAL (
        SELECT coalesce(sum(quantity - refunded_quantity), 0) AS quantity FROM order_item WHERE order_id = o.id
      ) lines
      WHERE ${this.counted(null)}
      GROUP BY o.event_id`;
  }

  /** The Finance download. The event's name is read in the same query, as the order export does. */
  byEventWithNames() {
    return this.database.$queryRaw<NamedEventRow[]>`
      SELECT o.event_id AS "eventId",
             e.name,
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
      GROUP BY o.event_id, e.name
      ORDER BY e.name, o.event_id`;
  }

  /** One row per email address, because guests have no account to group by. */
  async audience({ q, sort, dir, ...page }: ListAudienceQuery) {
    const words = q?.split(/\s+/).filter(Boolean) ?? [];
    const matches = words.map((word) => {
      const pattern = `%${escapeLike(word)}%`;

      return Prisma.sql`(o.email ILIKE ${pattern} OR o.first_name ILIKE ${pattern} OR o.last_name ILIKE ${pattern})`;
    });
    const search =
      matches.length === 0 ? Prisma.empty : Prisma.sql`AND ${Prisma.join(matches, ' AND ')}`;
    const direction = Prisma.raw(dir === 'asc' ? 'ASC' : 'DESC');
    const { skip, take } = pageWindow(page);
    const [rows, [count]] = await Promise.all([
      this.database.$queryRaw<AudienceRow[]>`
        SELECT o.email,
               (array_agg(o.first_name || ' ' || o.last_name ORDER BY o.paid_at DESC))[1] AS name,
               count(*)::int AS orders,
               coalesce(sum(lines.quantity), 0)::int AS items,
               coalesce(sum(${GROSS}), 0)::bigint AS spent,
               max(o.paid_at) AS "lastOrderAt"
        FROM "order" o
        CROSS JOIN LATERAL (
          SELECT coalesce(sum(quantity - refunded_quantity), 0) AS quantity FROM order_item WHERE order_id = o.id
        ) lines
        WHERE ${this.counted(null)} ${search}
        GROUP BY o.email
        ORDER BY ${AUDIENCE_ORDER[sort]} ${direction}, o.email ASC
        LIMIT ${take} OFFSET ${skip}`,
      this.database.$queryRaw<[{ total: number }]>`
        SELECT count(DISTINCT o.email)::int AS total
        FROM "order" o
        WHERE ${this.counted(null)} ${search}`,
    ]);

    return { rows, total: count.total };
  }
}
