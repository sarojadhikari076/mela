import { toSlug, type ArtistOption, type DiscoveryCity, type VenueOption } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import type { TenantTransaction } from '#core/tenancy/tenant-prisma.service.js';

const SLUG_MAX_LENGTH = 60;
/** What a search box offers at once: enough to choose from, few enough to read. */
const OPTIONS_LIMIT = 10;

type NewVenue = { name: string; address: string; cityId: string };

/**
 * Cities, venues and artists as organisers pick them for an event (decision 532). Venues and
 * artists are shared and not tenant rows, so they are read and made here with the platform client;
 * an event's lineup is the organiser's, so it is written in their transaction.
 */
@Injectable()
export class PlacesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async cities(): Promise<DiscoveryCity[]> {
    return this.prisma.city.findMany({
      orderBy: [{ countryCode: 'asc' }, { name: 'asc' }],
      select: { id: true, slug: true, name: true, nameNe: true, countryCode: true, timezone: true },
    });
  }

  async cityExists(id: string): Promise<boolean> {
    return (await this.prisma.city.count({ where: { id } })) > 0;
  }

  /** Names containing the words, closest first; merged venues are never offered. */
  async venues(q: string, cityId: string | undefined): Promise<VenueOption[]> {
    const rows = await this.prisma.venue.findMany({
      where: {
        mergedIntoId: null,
        name: { contains: q, mode: 'insensitive' },
        ...(cityId !== undefined && { cityId }),
      },
      orderBy: { name: 'asc' },
      take: OPTIONS_LIMIT,
      select: {
        id: true,
        name: true,
        address: true,
        cityId: true,
        city: { select: { name: true } },
      },
    });

    return rows.map(({ city, ...venue }) => ({ ...venue, cityName: city.name }));
  }

  artists(q: string): Promise<ArtistOption[]> {
    return this.prisma.artist.findMany({
      where: { mergedIntoId: null, name: { contains: q, mode: 'insensitive' } },
      orderBy: { name: 'asc' },
      take: OPTIONS_LIMIT,
      select: { id: true, name: true },
    });
  }

  /** The venue a chosen one stands for now: itself, or the one it was merged into. */
  async canonicalVenue(id: string): Promise<{ id: string; cityId: string } | null> {
    const venue = await this.prisma.venue.findUnique({
      where: { id },
      select: { id: true, cityId: true, mergedInto: { select: { id: true, cityId: true } } },
    });

    return venue && (venue.mergedInto ?? { id: venue.id, cityId: venue.cityId });
  }

  /** The same name in the same city is the same venue, whatever its capitals. */
  async findOrCreateVenue({ name, address, cityId }: NewVenue): Promise<string> {
    const found = await this.prisma.venue.findFirst({
      where: { cityId, mergedIntoId: null, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });

    if (found) {
      return found.id;
    }

    const city = await this.prisma.city.findUniqueOrThrow({ where: { id: cityId } });
    const slug = await this.freeSlug('venue', toSlug(`${name} ${city.slug}`, SLUG_MAX_LENGTH));
    const { id } = await this.prisma.venue.create({ data: { slug, name, address, cityId } });

    return id;
  }

  /**
   * One artist id for each entry, in order: a chosen artist as it stands now (merged ones are
   * followed), a typed name as the artist of that name, made if there is none. Null for an id that
   * doesn't exist, which the caller refuses.
   */
  async artistIdsFor(
    entries: { artistId: string | null; name: string }[],
  ): Promise<(string | null)[]> {
    const ids: (string | null)[] = [];

    for (const { artistId, name } of entries) {
      ids.push(
        artistId === null
          ? await this.findOrCreateArtist(name)
          : await this.canonicalArtist(artistId),
      );
    }

    return ids;
  }

  /** The lineup, replaced whole, in the organiser's transaction. Each artist once, first place kept. */
  async replaceLineup(
    transaction: TenantTransaction,
    eventId: string,
    organizationId: string,
    artistIds: string[],
  ): Promise<void> {
    await transaction.eventArtist.deleteMany({ where: { eventId } });

    // One at a time: the tenant client checks each row it writes, and refuses `createMany`.
    for (const [position, artistId] of [...new Set(artistIds)].entries()) {
      await transaction.eventArtist.create({
        data: { eventId, artistId, organizationId, position },
      });
    }
  }

  private async canonicalArtist(id: string): Promise<string | null> {
    const artist = await this.prisma.artist.findUnique({
      where: { id },
      select: { id: true, mergedIntoId: true },
    });

    return artist && (artist.mergedIntoId ?? artist.id);
  }

  private async findOrCreateArtist(name: string): Promise<string> {
    const found = await this.prisma.artist.findFirst({
      where: { mergedIntoId: null, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    });

    if (found) {
      return found.id;
    }

    const slug = await this.freeSlug('artist', toSlug(name, SLUG_MAX_LENGTH) || 'artist');
    const { id } = await this.prisma.artist.create({ data: { slug, name } });

    return id;
  }

  /** `base`, or `base-2`, `base-3` and on, whichever is free. */
  private async freeSlug(table: 'venue' | 'artist', base: string): Promise<string> {
    const where = { slug: { startsWith: base } };
    const taken = new Set(
      (table === 'venue'
        ? await this.prisma.venue.findMany({ where, select: { slug: true } })
        : await this.prisma.artist.findMany({ where, select: { slug: true } })
      ).map(({ slug }) => slug),
    );
    let slug = base;

    for (let suffix = 2; taken.has(slug); suffix += 1) {
      slug = `${base}-${String(suffix)}`;
    }

    return slug;
  }
}
