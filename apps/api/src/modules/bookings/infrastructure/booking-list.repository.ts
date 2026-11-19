import type {
  BookingCounts,
  BookingListQuery,
  BookingRow,
  BookingSort,
  BookingStatus,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { pageWindow } from '#core/http/pagination.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { SUMMARY, toSummary } from './bookings.repository.js';

/** Fewer digits than this are part of a name, not a run of a number worth matching. */
const PHONE_DIGITS_MIN = 3;

/**
 * Every word of the search must match the family's name or, when it has three digits or more, the
 * digits of their number, so "basnet 9841" and "984-155" both find the Basnets. With the hall.
 */
function searchWhere({ q, hallId }: BookingListQuery): Prisma.BookingWhereInput {
  const words = q?.split(/\s+/u).filter(Boolean) ?? [];

  return {
    ...(hallId && { hallId }),
    AND: words.map((word) => {
      const digits = word.replace(/\D/gu, '');

      return {
        OR: [
          { familyName: { contains: word, mode: 'insensitive' as const } },
          ...(digits.length >= PHONE_DIGITS_MIN ? [{ familyPhone: { contains: digits } }] : []),
        ],
      };
    }),
  };
}

type StatusGroup = { status: BookingStatus; _count: { _all: number } };

function countsOf(groups: readonly StatusGroup[]): BookingCounts {
  const count = (status: BookingStatus) =>
    groups.find((group) => group.status === status)?._count._all ?? 0;

  return {
    ALL: groups.reduce((sum, group) => sum + group._count._all, 0),
    ENQUIRY: count('ENQUIRY'),
    HELD: count('HELD'),
    CONFIRMED: count('CONFIRMED'),
    COMPLETED: count('COMPLETED'),
    CANCELLED: count('CANCELLED'),
  };
}

export type BookingListArgs = { query: BookingListQuery; sort: BookingSort };

export type BookingListPage = { rows: BookingRow[]; total: number; counts: BookingCounts };

/**
 * The bookings list (decision 822): one page, the states' counts under the same search and hall,
 * and each row's agreed total and the money a cashier has seen against it. Three reads side by
 * side, every one through the tenant's client, so a venue only ever reads its own.
 */
@Injectable()
export class BookingListRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  async list({ query, sort }: BookingListArgs): Promise<BookingListPage> {
    const where = searchWhere(query);
    const inState = { ...where, ...(query.status && { status: query.status }) };
    const { skip, take } = pageWindow(query);
    const [rows, total, groups] = await Promise.all([
      this.prisma.client.booking.findMany({
        where: inState,
        orderBy:
          sort === 'date'
            ? [{ date: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }, { id: 'desc' }]
            : [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take,
        select: {
          ...SUMMARY,
          totalMinor: true,
          payments: { where: { status: 'CONFIRMED' }, select: { amountMinor: true } },
        },
      }),
      this.prisma.client.booking.count({ where: inState }),
      this.prisma.client.booking.groupBy({ by: ['status'], where, _count: { _all: true } }),
    ]);

    return {
      rows: rows.map(({ totalMinor, payments, ...row }) => ({
        ...toSummary(row),
        totalMinor,
        dueMinor:
          totalMinor === null || row.status === 'CANCELLED'
            ? null
            : totalMinor - payments.reduce((sum, { amountMinor }) => sum + amountMinor, 0),
      })),
      total,
      counts: countsOf(groups),
    };
  }
}
