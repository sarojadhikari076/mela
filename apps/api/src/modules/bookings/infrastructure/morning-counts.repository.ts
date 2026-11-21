import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { toDay } from './bookings.repository.js';

/**
 * What the morning's pushes count across every venue (decision 1001): the functions on a day, and
 * the venues with an instalment falling due on a day. Counts and ids only; what is still owed is
 * then worked out in each venue's own context.
 */
@Injectable()
export class MorningCountsRepository {
  constructor(private readonly root: PrismaService) {}

  /** Each venue's functions on a day, held or confirmed. */
  async functionsOn(day: string): Promise<Map<string, number>> {
    const rows = await this.root.booking.groupBy({
      by: ['organizationId'],
      where: { date: toDay(day), status: { in: ['HELD', 'CONFIRMED'] } },
      _count: { _all: true },
    });

    return new Map(rows.map(({ organizationId, _count }) => [organizationId, _count._all]));
  }

  /** The venues with an instalment due on a day, on a booking still standing. */
  async venuesDueOn(day: string): Promise<string[]> {
    const rows = await this.root.bookingInstalment.findMany({
      where: { dueOn: toDay(day), booking: { status: { in: ['HELD', 'CONFIRMED'] } } },
      distinct: ['organizationId'],
      select: { organizationId: true },
    });

    return rows.map(({ organizationId }) => organizationId);
  }
}
