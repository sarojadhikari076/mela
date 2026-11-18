import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { LISTED, upcoming } from './listed-sql.js';

/** An event whose card price is due to be worked out again. */
export type DuePricing = { eventId: string; slug: string };

/** All-in, in minor units. Each is null when no ticket fits. */
export type CardPrices = { fromPriceMinor: number | null; fromPaidPriceMinor: number | null };

/**
 * The card's "from" price is a projection (decision 523): the catalog works it out with the same
 * code as the event page and records it here, so the listing can filter and sort on a column
 * instead of pricing every card on every request.
 */
@Injectable()
export class ListingPricesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Listed events still to come whose price is older than `staleBefore`, never-priced first. Only
   * listed ones, because no card shows any other.
   */
  due(now: Date, staleBefore: Date, limit: number): Promise<DuePricing[]> {
    return this.prisma.$queryRaw<DuePricing[]>`
      SELECT e.id AS "eventId", e.slug
      FROM event e
      JOIN organization org ON org.id = e.organization_id
      LEFT JOIN event_listing l ON l.event_id = e.id
      WHERE ${LISTED} AND ${upcoming(now)}
        AND (l.priced_at IS NULL OR l.priced_at < ${staleBefore})
      ORDER BY l.priced_at NULLS FIRST, e.id
      LIMIT ${limit}`;
  }

  /** Null when nothing is on sale. Leaves the featured place alone. */
  async record(eventId: string, prices: CardPrices, at: Date): Promise<void> {
    await this.prisma.eventListing.upsert({
      where: { eventId },
      create: { eventId, ...prices, pricedAt: at },
      update: { ...prices, pricedAt: at },
    });
  }
}
