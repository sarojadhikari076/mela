import type { CityInput, DiscoveryEvent, MergeCandidate, PlatformDiscovery } from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { LISTED, upcoming, upcomingCount } from './listed-sql.js';

/** The most listed events the console offers to feature at once. */
const CANDIDATES_LIMIT = 50;
const MERGE_SEARCH_LIMIT = 20;

type EventRow = Omit<DiscoveryEvent, 'startsAt'> & { startsAt: Date };
type Named = { id: string; name: string };

const EVENT_COLUMNS = Prisma.sql`
  e.id, e.name, e.slug, org.name AS "organiserName", c.name AS "cityName",
  (SELECT min(o.starts_at) FROM occurrence o WHERE o.event_id = e.id AND o.ends_at > now())
    AS "startsAt"`;

const toEvent = ({ startsAt, ...event }: EventRow): DiscoveryEvent => ({
  ...event,
  startsAt: startsAt.toISOString(),
});

/**
 * What Mela's staff change in discovery (decision 533): the featured shelf, merged artists and
 * venues, and cities. Every write takes the console's transaction, so its platform log entry
 * lands with it or not at all.
 */
@Injectable()
export class CurationRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The shelf in order, what is listed and could join it, soonest first, and every city. */
  async overview(now: Date): Promise<PlatformDiscovery> {
    const [featured, listed, cities] = await Promise.all([
      this.prisma.$queryRaw<EventRow[]>`
        SELECT ${EVENT_COLUMNS}
        FROM event_listing l JOIN event e ON e.id = l.event_id
        JOIN organization org ON org.id = e.organization_id
        LEFT JOIN city c ON c.id = e.city_id
        WHERE l.featured_rank IS NOT NULL AND ${LISTED} AND ${upcoming(now)}
        ORDER BY l.featured_rank`,
      this.prisma.$queryRaw<EventRow[]>`
        SELECT ${EVENT_COLUMNS}
        FROM event e JOIN organization org ON org.id = e.organization_id
        LEFT JOIN city c ON c.id = e.city_id
        LEFT JOIN event_listing l ON l.event_id = e.id
        WHERE ${LISTED} AND ${upcoming(now)} AND l.featured_rank IS NULL
        ORDER BY "startsAt", e.id
        LIMIT ${CANDIDATES_LIMIT}`,
      this.prisma.$queryRaw<PlatformDiscovery['cities']>`
        SELECT c.id, c.slug, c.name, c.name_ne AS "nameNe", c.country_code AS "countryCode",
          c.timezone, ${upcomingCount(now, Prisma.sql`e.city_id = c.id`)} AS "upcomingCount"
        FROM city c ORDER BY c.country_code, c.name`,
    ]);

    return { featured: featured.map(toEvent), listed: listed.map(toEvent), cities };
  }

  /** The names of the events asked for, which must all be listed and still to come. */
  listedNames(now: Date, ids: string[]): Promise<Named[]> {
    if (ids.length === 0) {
      return Promise.resolve([]);
    }

    return this.prisma.$queryRaw<Named[]>`
      SELECT e.id, e.name FROM event e JOIN organization org ON org.id = e.organization_id
      WHERE e.id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
        AND ${LISTED} AND ${upcoming(now)}`;
  }

  /** The whole shelf, in order: rank 1 first, everything else off it. */
  async setFeatured(transaction: Prisma.TransactionClient, ids: string[], at: Date): Promise<void> {
    await transaction.eventListing.updateMany({
      where: { featuredRank: { not: null } },
      data: { featuredRank: null, featuredAt: null },
    });

    for (const [index, eventId] of ids.entries()) {
      await transaction.eventListing.upsert({
        where: { eventId },
        create: { eventId, featuredRank: index + 1, featuredAt: at },
        update: { featuredRank: index + 1, featuredAt: at },
      });
    }
  }

  /** Artists or venues by name, for staff choosing two to merge, with how many events use each. */
  candidates(kind: 'artist' | 'venue', q: string): Promise<MergeCandidate[]> {
    const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`;

    return kind === 'artist'
      ? this.prisma.$queryRaw<MergeCandidate[]>`
          SELECT a.id, a.name, a.slug, '' AS detail,
            (SELECT count(*)::int FROM event_artist ea WHERE ea.artist_id = a.id) AS "eventCount"
          FROM artist a WHERE a.merged_into_id IS NULL AND a.name ILIKE ${pattern}
          ORDER BY a.name LIMIT ${MERGE_SEARCH_LIMIT}`
      : this.prisma.$queryRaw<MergeCandidate[]>`
          SELECT v.id, v.name, v.slug, c.name AS detail,
            (SELECT count(*)::int FROM event e WHERE e.venue_id = v.id) AS "eventCount"
          FROM venue v JOIN city c ON c.id = v.city_id
          WHERE v.merged_into_id IS NULL AND v.name ILIKE ${pattern}
          ORDER BY v.name LIMIT ${MERGE_SEARCH_LIMIT}`;
  }

  /** Both artists, if both exist and neither is merged already. */
  async liveArtists(id: string, intoId: string): Promise<[Named, Named] | null> {
    const rows = await this.prisma.artist.findMany({
      where: { id: { in: [id, intoId] }, mergedIntoId: null },
      select: { id: true, name: true },
    });

    return pair(rows, id, intoId);
  }

  async liveVenues(id: string, intoId: string): Promise<[Named, Named] | null> {
    const rows = await this.prisma.venue.findMany({
      where: { id: { in: [id, intoId] }, mergedIntoId: null },
      select: { id: true, name: true },
    });

    return pair(rows, id, intoId);
  }

  /**
   * Moves `id`'s lineup places to `intoId`, dropping a place where the event already has both, and
   * forwards `id` and anything already forwarded to it, so no chain is ever longer than one.
   */
  async mergeArtist(
    transaction: Prisma.TransactionClient,
    id: string,
    intoId: string,
  ): Promise<void> {
    await transaction.$executeRaw`
      DELETE FROM event_artist ea WHERE ea.artist_id = ${id}::uuid
        AND EXISTS (SELECT 1 FROM event_artist kept
          WHERE kept.event_id = ea.event_id AND kept.artist_id = ${intoId}::uuid)`;
    await transaction.eventArtist.updateMany({
      where: { artistId: id },
      data: { artistId: intoId },
    });
    await transaction.artist.updateMany({
      where: { mergedIntoId: id },
      data: { mergedIntoId: intoId },
    });
    await transaction.artist.update({ where: { id }, data: { mergedIntoId: intoId } });
  }

  /** Forwards a venue. Its events are moved by the events module, in the same transaction. */
  async markVenueMerged(
    transaction: Prisma.TransactionClient,
    id: string,
    intoId: string,
  ): Promise<void> {
    await transaction.venue.updateMany({
      where: { mergedIntoId: id },
      data: { mergedIntoId: intoId },
    });
    await transaction.venue.update({ where: { id }, data: { mergedIntoId: intoId } });
  }

  createCity(transaction: Prisma.TransactionClient, input: CityInput): Promise<Named> {
    return transaction.city.create({ data: input, select: { id: true, name: true } });
  }

  /** Null if there's no such city. The slug stays: it is in every link to the city's page. */
  async updateCity(
    transaction: Prisma.TransactionClient,
    id: string,
    { name, nameNe, countryCode, timezone }: CityInput,
  ): Promise<Named | null> {
    const { count } = await transaction.city.updateMany({
      where: { id },
      data: { name, nameNe, countryCode, timezone },
    });

    return count === 0 ? null : { id, name };
  }
}

function pair(rows: Named[], id: string, intoId: string): [Named, Named] | null {
  const from = rows.find((row) => row.id === id);
  const into = rows.find((row) => row.id === intoId);

  return from && into && id !== intoId ? [from, into] : null;
}
