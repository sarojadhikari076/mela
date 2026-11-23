import type { BrandColorId } from '@mela/contracts';
import { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { everListed, hasUpcoming, upcomingCount } from './listed-sql.js';

/** One sitemap file's most, by the sitemap protocol; past that, an index of files. */
const SITEMAP_PAGES = 50_000;

export type CityRow = {
  slug: string;
  name: string;
  nameNe: string;
  countryCode: string;
  timezone: string;
  upcomingCount: number;
};

export type SitemapRow = { slug: string; updatedAt: Date };

export type ArtistRow = { slug: string; name: string; upcomingCount: number };

export type VenueRow = {
  slug: string;
  name: string;
  address: string;
  placeSlug: string;
  placeName: string;
  placeNameNe: string;
  upcomingCount: number;
};

export type OrganizerRow = {
  slug: string;
  name: string;
  about: string;
  links: string[];
  logo: string | null;
  brandColor: BrandColorId;
  upcomingCount: number;
};

/** What an event page links to: its city, its venue and its lineup, in billing order. */
export type EventPlaces = {
  organiserSlug: string;
  place: { slug: string; name: string; nameNe: string } | null;
  venue: { slug: string; name: string } | null;
  lineup: { slug: string; name: string }[];
};

const CITY_COLUMNS = Prisma.sql`
  c.slug, c.name, c.name_ne AS "nameNe", c.country_code AS "countryCode", c.timezone`;

/**
 * The public pages that aren't events (decision 526). A merged artist or venue answers as the one
 * it was merged into, so an old link still lands; the storefront sees a different slug and
 * redirects. An artist, venue or organiser is shown only once something listed points at it, so a
 * private event's lineup stays private.
 */
@Injectable()
export class DiscoveryPagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every city, busiest first, for "Browse by city". */
  cities(now: Date): Promise<CityRow[]> {
    return this.prisma.$queryRaw<CityRow[]>`
      SELECT ${CITY_COLUMNS}, ${upcomingCount(now, Prisma.sql`e.city_id = c.id`)} AS "upcomingCount"
      FROM city c
      ORDER BY "upcomingCount" DESC, c.name`;
  }

  async city(now: Date, slug: string): Promise<CityRow | null> {
    const [row] = await this.prisma.$queryRaw<CityRow[]>`
      SELECT ${CITY_COLUMNS}, ${upcomingCount(now, Prisma.sql`e.city_id = c.id`)} AS "upcomingCount"
      FROM city c WHERE c.slug = ${slug}`;

    return row ?? null;
  }

  async artist(now: Date, slug: string): Promise<ArtistRow | null> {
    const lineup = Prisma.sql`EXISTS (
      SELECT 1 FROM event_artist ea WHERE ea.event_id = e.id AND ea.artist_id = a.id)`;
    const [row] = await this.prisma.$queryRaw<ArtistRow[]>`
      SELECT a.slug, a.name, ${upcomingCount(now, lineup)} AS "upcomingCount"
      FROM artist asked JOIN artist a ON a.id = coalesce(asked.merged_into_id, asked.id)
      WHERE asked.slug = ${slug} AND ${everListed(lineup)}`;

    return row ?? null;
  }

  async venue(now: Date, slug: string): Promise<VenueRow | null> {
    const held = Prisma.sql`e.venue_id = v.id`;
    const [row] = await this.prisma.$queryRaw<VenueRow[]>`
      SELECT v.slug, v.name, v.address, c.slug AS "placeSlug", c.name AS "placeName",
        c.name_ne AS "placeNameNe", ${upcomingCount(now, held)} AS "upcomingCount"
      FROM venue asked JOIN venue v ON v.id = coalesce(asked.merged_into_id, asked.id)
      JOIN city c ON c.id = v.city_id
      WHERE asked.slug = ${slug} AND ${everListed(held)}`;

    return row ?? null;
  }

  async organizer(now: Date, slug: string): Promise<OrganizerRow | null> {
    const theirs = Prisma.sql`e.organization_id = o.id`;
    const [row] = await this.prisma.$queryRaw<OrganizerRow[]>`
      SELECT o.slug, o.name, o.about, coalesce(o.profile_links, '{}') AS links, o.logo,
        o.brand_color AS "brandColor", ${upcomingCount(now, theirs)} AS "upcomingCount"
      FROM organization o
      WHERE o.slug = ${slug} AND o.suspended_at IS NULL AND ${everListed(theirs)}`;

    return row ?? null;
  }

  /**
   * Artists and venues with a listed event still to come, which are the pages worth a crawler's
   * visit. A merged one is left out: its address only sends people on.
   */
  async sitemap(now: Date): Promise<{ artists: SitemapRow[]; venues: SitemapRow[] }> {
    const [artists, venues] = await Promise.all([
      this.prisma.$queryRaw<SitemapRow[]>`
        SELECT a.slug, a.updated_at AS "updatedAt" FROM artist a
        WHERE a.merged_into_id IS NULL AND ${hasUpcoming(
          now,
          Prisma.sql`EXISTS (
            SELECT 1 FROM event_artist ea WHERE ea.event_id = e.id AND ea.artist_id = a.id)`,
        )}
        ORDER BY a.slug LIMIT ${SITEMAP_PAGES}`,
      this.prisma.$queryRaw<SitemapRow[]>`
        SELECT v.slug, v.updated_at AS "updatedAt" FROM venue v
        WHERE v.merged_into_id IS NULL AND ${hasUpcoming(now, Prisma.sql`e.venue_id = v.id`)}
        ORDER BY v.slug LIMIT ${SITEMAP_PAGES}`,
    ]);

    return { artists, venues };
  }

  /** For the event page, which is reachable by its link whether or not it is listed. */
  async eventPlaces(eventId: string): Promise<EventPlaces> {
    const [[event], lineup] = await Promise.all([
      this.prisma.$queryRaw<
        {
          organiserSlug: string;
          placeSlug: string | null;
          placeName: string | null;
          placeNameNe: string | null;
          venueSlug: string | null;
          venueName: string | null;
        }[]
      >`
        SELECT org.slug AS "organiserSlug", c.slug AS "placeSlug", c.name AS "placeName",
          c.name_ne AS "placeNameNe", v.slug AS "venueSlug", v.name AS "venueName"
        FROM event e JOIN organization org ON org.id = e.organization_id
        LEFT JOIN city c ON c.id = e.city_id
        LEFT JOIN venue v ON v.id = e.venue_id
        WHERE e.id = ${eventId}::uuid`,
      this.prisma.eventArtist.findMany({
        where: { eventId },
        orderBy: { position: 'asc' },
        select: { artist: { select: { slug: true, name: true } } },
      }),
    ]);

    return {
      organiserSlug: event?.organiserSlug ?? '',
      place:
        event?.placeSlug && event.placeName && event.placeNameNe
          ? { slug: event.placeSlug, name: event.placeName, nameNe: event.placeNameNe }
          : null,
      venue:
        event?.venueSlug && event.venueName
          ? { slug: event.venueSlug, name: event.venueName }
          : null,
      lineup: lineup.map(({ artist }) => artist),
    };
  }
}
