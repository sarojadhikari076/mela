import type { BrandColorId, PublicEventCard } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import type { Page } from '#core/queue/batches.js';

import { MediaService } from '../../media/index.js';

import { REACHABLE } from './event-rows.js';

/** What a takedown or a restore was applied to, named well enough to write an email about. */
type TakedownResult = {
  name: string;
  organizationId: string;
  organizationName: string;
  slug: string;
  wasDown: boolean;
};

/**
 * The reads and writes that cross organisations: what a buyer sees, and what Mela's own
 * staff decide about it. Every one of these is unscoped on purpose, which is why they are here and
 * not on `EventsRepository`, where the tenant client refuses anything it cannot scope.
 */
@Injectable()
export class PublicEventsRepository {
  constructor(
    private readonly database: PrismaService,
    private readonly media: MediaService,
  ) {}

  /** Public, so it spans organisers, and asks for nothing a card doesn't show. */
  async listUpcoming(now: Date, limit: number): Promise<PublicEventCard[]> {
    const rows = await this.database.occurrence.findMany({
      // Both sides have to agree: the organiser asked to be listed, and staff approved it. A
      // link works either way, which is how a private event sells without appearing here.
      where: {
        endsAt: { gt: now },
        event: { status: 'PUBLISHED', isListed: true, discovery: 'APPROVED', ...REACHABLE },
      },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: limit,
      // Named rather than included. `include` on the event pulled all of its columns to populate
      // nine fields, and one of them is `description`, which has no length limit — so a listing of
      // cards carried every listed event's full prose across the wire and then dropped it.
      select: {
        startsAt: true,
        event: {
          select: {
            id: true,
            name: true,
            slug: true,
            summary: true,
            venueName: true,
            city: true,
            timezone: true,
            organizationId: true,
            coverImageId: true,
            organization: { select: { name: true } },
          },
        },
      },
    });

    return rows.map(({ startsAt, event }) => ({
      id: event.id,
      name: event.name,
      slug: event.slug,
      summary: event.summary,
      venueName: event.venueName,
      city: event.city,
      timezone: event.timezone,
      coverImageUrl: this.media.publicUrlIn(event.organizationId, event.coverImageId),
      organiserName: event.organization.name,
      startsAt: startsAt.toISOString(),
    }));
  }

  /** Who sells this event, and the colour their emails and pages are accented with. */
  async organiser(id: string): Promise<{ name: string; brandColor: BrandColorId }> {
    const { organization } = await this.database.event.findUniqueOrThrow({
      where: { id },
      select: { organization: { select: { name: true, brandColor: true } } },
    });

    return organization;
  }

  /** Slugs are unique across the platform, so this is how a buyer's request finds its tenant. */
  findBySlug(slug: string) {
    return this.database.event.findFirst({
      where: { slug, status: { in: ['PUBLISHED', 'CANCELLED'] }, ...REACHABLE },
      select: {
        id: true,
        organizationId: true,
        organization: { select: { name: true, brandColor: true } },
      },
    });
  }

  /** Every organisation's live events starting in the window, for reminders. */
  listStartingBetween(from: Date, to: Date, { after, limit }: Page) {
    return this.database.event.findMany({
      where: {
        status: 'PUBLISHED',
        occurrences: { some: { startsAt: { gte: from, lt: to } } },
        ...(after !== undefined && { id: { gt: after } }),
      },
      orderBy: { id: 'asc' },
      take: limit,
      select: { id: true, organizationId: true },
    });
  }

  /** Every organisation's, for the scheduled-publish job. */
  listDuePublishes(now: Date, limit: number) {
    return this.database.event.findMany({
      where: { status: 'DRAFT', publishAt: { lte: now } },
      orderBy: { publishAt: 'asc' },
      take: limit,
      select: { id: true, organizationId: true, version: true },
    });
  }

  /**
   * For Mela staff, in their transaction so the platform log is written with the change.
   * Null if there's no such event.
   */
  async setDiscovery(
    transaction: Prisma.TransactionClient,
    id: string,
    discovery: 'APPROVED' | 'REJECTED',
  ): Promise<{ name: string; organizationId: string; slug: string } | null> {
    const event = await transaction.event.findUnique({
      where: { id },
      select: { name: true, organizationId: true, slug: true },
    });

    if (event) {
      await transaction.event.update({ where: { id }, data: { discovery } });
    }

    return event;
  }

  /**
   * A reason takes it down, and null restores it. Returns what it was, or null if it's missing.
   * The organisation's name comes back too, because the notice staff send names both (doc 18,
   * Phase 7 item 6) and reading it afterwards would be a second query outside the transaction.
   */
  async setTakedown(
    transaction: Prisma.TransactionClient,
    id: string,
    reason: string | null,
  ): Promise<TakedownResult | null> {
    const event = await transaction.event.findUnique({
      where: { id },
      select: {
        name: true,
        organizationId: true,
        slug: true,
        takenDownAt: true,
        organization: { select: { name: true } },
      },
    });

    if (!event) {
      return null;
    }

    await transaction.event.update({
      where: { id },
      data: reason
        ? { takenDownAt: event.takenDownAt ?? new Date(), takedownReason: reason }
        : { takenDownAt: null, takedownReason: null },
    });

    return {
      name: event.name,
      organizationId: event.organizationId,
      organizationName: event.organization.name,
      slug: event.slug,
      wasDown: event.takenDownAt !== null,
    };
  }
}
