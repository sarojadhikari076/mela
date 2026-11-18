import type { EventType, PublicEventSearch } from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import type { ListingCursor } from '../domain/listing-cursor.js';
import { prefixQuery } from '../domain/search-terms.js';

import { LISTED } from './listed-sql.js';

/** One card's worth of an event, as the statement returns it. */
export type CardRow = {
  id: string;
  name: string;
  slug: string;
  summary: string;
  venueName: string;
  city: string;
  timezone: string;
  category: EventType;
  currency: string;
  coverImageId: string | null;
  organizationId: string;
  organiserName: string;
  organiserSlug: string;
  updatedAt: Date;
  startsAt: Date;
  endsAt: Date;
  fromPriceMinor: number | null;
  fromPaidPriceMinor: number | null;
  /** Chosen by staff, not merely soon (decision 528). */
  featured: boolean;
  placeSlug: string | null;
  placeName: string | null;
  placeNameNe: string | null;
};

export type SearchFilters = Omit<PublicEventSearch, 'cursor' | 'limit' | 'featured'> & {
  after: ListingCursor | null;
  limit: number;
};

/**
 * How alike a typed word and a name must be for a typo to still find it (decision 522).
 * `pg_trgm`'s default of 0.6 misses "kathmndu" for Kathmandu (0.58); 0.5 still refuses
 * unrelated words. Set for the statement's own transaction only.
 */
const WORD_SIMILARITY = '0.5';

const COLUMNS = Prisma.sql`
  e.id, e.name, e.slug, e.summary, e.venue_name AS "venueName", e.city, e.timezone,
  e.event_type AS category, e.currency, e.cover_image_id AS "coverImageId",
  e.organization_id AS "organizationId", org.name AS "organiserName",
  org.slug AS "organiserSlug", e.updated_at AS "updatedAt",
  oc.starts_at AS "startsAt", oc.ends_at AS "endsAt",
  l.from_price_minor AS "fromPriceMinor", l.from_paid_price_minor AS "fromPaidPriceMinor",
  l.featured_rank IS NOT NULL AS featured,
  c.slug AS "placeSlug", c.name AS "placeName", c.name_ne AS "placeNameNe"`;

const JOINS = Prisma.sql`
  JOIN event e ON e.id = oc.event_id
  JOIN organization org ON org.id = e.organization_id
  LEFT JOIN event_listing l ON l.event_id = e.id
  LEFT JOIN city c ON c.id = e.city_id`;

/** So a `%` or `_` a buyer types is looked for, not read as a wildcard. */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

/**
 * The events the words find, as a union of index lookups (decision 522): whole or half-typed words
 * through `event_search_vector_idx`, and near misses of an event's, venue's or artist's name
 * through their trigram indexes. A union rather than one OR, so each arm can use its own index
 * instead of the planner testing every listed event against all of them.
 */
function matching(q: string): Prisma.Sql {
  const words = prefixQuery(q);
  const fullText =
    words === null
      ? Prisma.empty
      : Prisma.sql`SELECT id FROM event WHERE search_vector @@ to_tsquery('simple', ${words}) UNION`;

  return Prisma.sql`e.id IN (${fullText}
    SELECT id FROM event WHERE ${q} <% name
    UNION SELECT ev.id FROM venue v JOIN event ev ON ev.venue_id = v.id WHERE ${q} <% v.name
    UNION SELECT ea.event_id FROM artist a JOIN event_artist ea ON ea.artist_id = a.id
      WHERE ${q} <% a.name
    UNION SELECT ec.id FROM city ci JOIN event ec ON ec.city_id = ci.id
      WHERE ${q} <% ci.name OR ci.name_ne LIKE ${`${escapeLike(q)}%`})`;
}

/** Each filter the buyer set, as a condition on the event, its organiser, city or price. */
function conditions(filters: SearchFilters): Prisma.Sql[] {
  const { q, city, artist, venue, organizer, category, price, maxPrice, currency } = filters;

  return [
    q ? matching(q) : null,
    city && Prisma.sql`c.slug = ${city}`,
    venue && Prisma.sql`e.venue_id = (SELECT id FROM venue WHERE slug = ${venue})`,
    organizer && Prisma.sql`org.slug = ${organizer}`,
    category && Prisma.sql`e.event_type = ${category}::event_type`,
    filters.abroad && Prisma.sql`c.country_code <> 'NP'`,
    price === 'FREE' && Prisma.sql`l.from_price_minor = 0`,
    maxPrice !== undefined &&
      currency !== undefined &&
      Prisma.sql`e.currency = ${currency} AND l.from_price_minor <= ${maxPrice}`,
    artist &&
      Prisma.sql`EXISTS (
        SELECT 1 FROM event_artist ea JOIN artist a ON a.id = ea.artist_id
        WHERE ea.event_id = e.id AND a.slug = ${artist})`,
  ].filter((condition): condition is Prisma.Sql => Boolean(condition));
}

/**
 * The public listing, search and every page that lists events (decisions 524 and 525). Unscoped on
 * purpose, as a buyer's view spans organisers; `LISTED` decides what may be seen.
 */
@Injectable()
export class ListingSearchRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One card per event, at its first date still to end within the window, soonest first. `next`
   * reads only dates still to end, through `occurrence_ends_at_starts_at_idx`, so the cost follows
   * what is coming up and never the history behind it (doc 20's listing item, measured in decision
   * 524). Ordering the page by `starts_at` straight off the occurrences let the planner walk
   * `occurrence_starts_at_idx` from the oldest date forward instead. A window overlaps a date rather
   * than containing it, so a festival already under way is still in "this weekend".
   */
  async search(now: Date, filters: SearchFilters): Promise<CardRow[]> {
    const endsAfter = filters.from && new Date(filters.from) > now ? new Date(filters.from) : now;
    const startsBefore = filters.to
      ? Prisma.sql`AND o.starts_at < ${new Date(filters.to)}`
      : Prisma.empty;
    const after = filters.after
      ? Prisma.sql`AND (oc.starts_at, e.id) > (${filters.after.startsAt}, ${filters.after.id}::uuid)`
      : Prisma.empty;
    const filtered = conditions(filters).reduce(
      (all, condition) => Prisma.sql`${all} AND ${condition}`,
      Prisma.empty,
    );

    const statement = Prisma.sql`
      SELECT ${COLUMNS}
      FROM (
        SELECT DISTINCT ON (o.event_id) o.event_id, o.starts_at, o.ends_at
        FROM occurrence o
        WHERE o.ends_at > ${endsAfter} ${startsBefore}
        ORDER BY o.event_id, o.starts_at, o.id
      ) oc ${JOINS}
      WHERE ${LISTED} ${filtered} ${after}
      ORDER BY oc.starts_at, e.id
      LIMIT ${filters.limit}`;

    if (!filters.q) {
      return this.prisma.$queryRaw<CardRow[]>(statement);
    }

    const [, rows] = await this.prisma.$transaction([
      this.prisma
        .$executeRaw`SELECT set_config('pg_trgm.word_similarity_threshold', ${WORD_SIMILARITY}, true)`,
      this.prisma.$queryRaw<CardRow[]>(statement),
    ]);

    return rows;
  }

  /** The home page's shelf, in the order staff gave it (decision 528), each at its next date. */
  featured(now: Date, limit: number): Promise<CardRow[]> {
    return this.prisma.$queryRaw<CardRow[]>`
      SELECT DISTINCT ON (l.featured_rank, e.id) ${COLUMNS}
      FROM occurrence oc ${JOINS}
      WHERE l.featured_rank IS NOT NULL AND oc.ends_at > ${now} AND ${LISTED}
      ORDER BY l.featured_rank, e.id, oc.starts_at
      LIMIT ${limit}`;
  }
}
