import type { BookingSummary, WaitlistEntryView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { SUMMARY, toDay, toSummary } from './bookings.repository.js';

/** A list the home shows the first of, with how many there are in all. */
export type Counted<Item> = { count: number; items: Item[] };

const OPEN = ['ENQUIRY', 'HELD'] as const;

/**
 * The forward book's reads (decision 679), on the tenant client, so a venue reads only its own.
 * Each list is counted and its first few read in parallel, so the home stays one round of queries.
 */
@Injectable()
export class ForwardBookRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  /** Held and confirmed bookings from `from` to `to`. A hold past its time no longer stands. */
  async functions(from: string, to: string, now: Date): Promise<BookingSummary[]> {
    const rows = await this.prisma.client.booking.findMany({
      where: {
        date: { gte: toDay(from), lte: toDay(to) },
        OR: [{ status: 'CONFIRMED' }, { status: 'HELD', heldUntil: { gt: now } }],
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      select: SUMMARY,
    });

    return rows.map(toSummary);
  }

  /** Holds that lapse after `now` and by `until`, soonest first. */
  async lapsing(now: Date, until: Date, take: number): Promise<Counted<BookingSummary>> {
    const where = { status: 'HELD', heldUntil: { gt: now, lte: until } } as const;
    const [count, rows] = await Promise.all([
      this.prisma.client.booking.count({ where }),
      this.prisma.client.booking.findMany({
        where,
        orderBy: [{ heldUntil: 'asc' }, { id: 'asc' }],
        take,
        select: SUMMARY,
      }),
    ]);

    return { count, items: rows.map(toSummary) };
  }

  /** Enquiries holding nothing, newest first. */
  async enquiries(take: number): Promise<Counted<BookingSummary>> {
    const where = { status: 'ENQUIRY' } as const;
    const [count, rows] = await Promise.all([
      this.prisma.client.booking.count({ where }),
      this.prisma.client.booking.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        select: SUMMARY,
      }),
    ]);

    return { count, items: rows.map(toSummary) };
  }

  /**
   * Families waiting on a slot from `from` on, with their booking still open. One whose slot has
   * freed comes first, since the manager calls them; then by the day they wait on.
   */
  async waitlist(from: string, take: number): Promise<Counted<WaitlistEntryView>> {
    const where = { date: { gte: toDay(from) }, booking: { status: { in: [...OPEN] } } };
    const [count, rows] = await Promise.all([
      this.prisma.client.waitlistEntry.count({ where }),
      this.prisma.client.waitlistEntry.findMany({
        where,
        orderBy: [{ freedAt: { sort: 'desc', nulls: 'last' } }, { date: 'asc' }, { id: 'asc' }],
        take,
        select: {
          id: true,
          bookingId: true,
          hallId: true,
          shiftId: true,
          date: true,
          freedAt: true,
          createdAt: true,
          booking: { select: { familyName: true, familyPhone: true } },
        },
      }),
    ]);

    return {
      count,
      items: rows.map(({ booking, date, freedAt, createdAt, ...entry }) => ({
        ...entry,
        familyName: booking.familyName,
        phone: booking.familyPhone,
        date: date.toISOString().slice(0, 10),
        freedAt: freedAt?.toISOString() ?? null,
        createdAt: createdAt.toISOString(),
      })),
    };
  }
}
