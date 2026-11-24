import {
  ORDER_STATUSES,
  SOLD_ORDER_KINDS,
  type ExportOrdersQuery,
  type ListAttendeesQuery,
  type ListOrdersQuery,
  type ListOrganizationOrdersQuery,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import {
  cappedTotal,
  nextCursorOf,
  seekPage,
  TOTAL_CAP,
  type KeysetColumn,
} from '#core/http/keyset.js';
import { everyWord, tabCounts } from '#core/http/pagination.js';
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
  soldBy: { select: { name: true } },
  // Its tax invoice, if one was issued (decision 468), named in the drawer.
  invoice: { select: { kind: true, fiscalYear: true, number: true, issuedAt: true } },
  timeline: { orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }], take: TIMELINE_LIMIT },
} satisfies Prisma.OrderInclude;

const WITH_BUYER = {
  order: { select: { code: true, firstName: true, lastName: true, email: true, kind: true } },
} satisfies Prisma.IssuedTicketInclude;

const SEARCHED_FIELDS = ['code', 'email', 'phone', 'firstName', 'lastName'] as const;
const EXPORT_LIMIT = 50_000;

/** Each sort's columns, with the id last so ties keep one order and a cursor names one row. */
function orderColumns({ sort, dir }: ListOrdersQuery): KeysetColumn[] {
  const columns: Record<ListOrdersQuery['sort'], KeysetColumn[]> = {
    paidAt: [{ field: 'paidAt', dir, kind: 'date' }],
    total: [{ field: 'totalMinor', dir, kind: 'number' }],
    code: [{ field: 'code', dir, kind: 'text' }],
    buyer: [
      { field: 'lastName', dir, kind: 'text' },
      { field: 'firstName', dir, kind: 'text' },
    ],
  };

  return [...columns[sort], { field: 'id', dir, kind: 'text' }];
}

const orderBy = (columns: readonly KeysetColumn[]): Prisma.OrderOrderByWithRelationInput[] =>
  columns.map(({ field, dir }) => ({ [field]: dir }));

/** Orders and attendees as an organiser lists, opens and exports them, through the tenant client. */
@Injectable()
export class OrdersReaderRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  sensitiveAnswers(orderId: string) {
    return this.prisma.client.orderAnswer.findMany({
      where: { orderId, isSensitive: true },
      orderBy: { id: 'asc' },
    });
  }

  /**
   * A range of calendar days is two instants on `paid_at`, as everywhere in this file. The page,
   * its capped total, and each status's count under every filter but the status, for the tabs:
   * three reads side by side, all through the tenant client.
   */
  async list(query: ListOrganizationOrdersQuery, timeZone: string) {
    const paidAt = dayRange(query.from, query.to, timeZone);
    const filtered: Prisma.OrderWhereInput = {
      kind: { in: [...SOLD_ORDER_KINDS] },
      ...(query.eventId && { eventId: query.eventId }),
      ...(paidAt && { paidAt }),
      AND: everyWord(query.q, SEARCHED_FIELDS),
    };
    const where = { ...filtered, ...(query.status && { status: query.status }) };
    const columns = orderColumns(query);
    const seek = seekPage(query, columns);
    const [rows, counted, groups] = await Promise.all([
      this.prisma.client.order.findMany({
        where: seek.where ? { AND: [where, seek.where] } : where,
        include: WITH_ITEMS,
        orderBy: orderBy(columns),
        skip: seek.skip,
        take: seek.take,
      }),
      // One past the cap tells a floor from an exact count, and stops the count there.
      this.prisma.client.order.count({ where, take: TOTAL_CAP + 1 }),
      this.prisma.client.order.groupBy({
        by: ['status'],
        where: filtered,
        _count: { _all: true },
      }),
    ]);

    return {
      rows,
      ...cappedTotal(counted),
      nextCursor: nextCursorOf(rows, query.pageSize, columns),
      counts: tabCounts(ORDER_STATUSES, groups),
    };
  }

  find(id: string) {
    return this.prisma.client.order.findFirst({ where: { id }, include: WITH_DETAIL });
  }

  listForExport(query: ExportOrdersQuery, timeZone: string) {
    const paidAt = dayRange(query.from, query.to, timeZone);

    return this.prisma.client.order.findMany({
      where: {
        kind: { in: [...SOLD_ORDER_KINDS] },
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
    const columns: KeysetColumn[] = [{ field: 'id', dir: 'asc', kind: 'text' }];
    const seek = seekPage(query, columns);
    const [rows, counted] = await Promise.all([
      this.prisma.client.issuedTicket.findMany({
        where: seek.where ? { AND: [where, seek.where] } : where,
        include: WITH_BUYER,
        orderBy: { id: 'asc' },
        skip: seek.skip,
        take: seek.take,
      }),
      this.prisma.client.issuedTicket.count({ where, take: TOTAL_CAP + 1 }),
    ]);

    return {
      rows,
      ...cappedTotal(counted),
      nextCursor: nextCursorOf(rows, query.pageSize, columns),
    };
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
}
