import { FEATURED_LIMIT, publicEventListSchema, publicSitemapSchema } from '@mela/contracts';
import type {
  PublicArtist,
  PublicCity,
  PublicCityList,
  PublicEventCard,
  PublicEventList,
  PublicEventSearch,
  PublicOrganizer,
  PublicSitemap,
  PublicVenue,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { JsonCache } from '#core/redis/json-cache.js';
import { Clock } from '#core/time/clock.js';

import { MediaService } from '../../media/index.js';
import {
  ArtistNotFoundError,
  CityNotFoundError,
  OrganizerNotFoundError,
  SearchBusyError,
  VenueNotFoundError,
} from '../domain/discovery-errors.js';
import { decodeCursor, encodeCursor } from '../domain/listing-cursor.js';
import {
  DiscoveryPagesRepository,
  type EventPlaces,
  type SitemapRow,
} from '../infrastructure/discovery-pages.repository.js';
import {
  ListingSearchRepository,
  type CardRow,
} from '../infrastructure/listing-search.repository.js';
import { SearchBudget } from '../infrastructure/search-budget.js';

/**
 * The sitemap's artists and venues change slowly, and a crawler visits it often, so it is kept
 * longer than a listing, whose time is `DISCOVERY_CACHE_SECONDS` (decision 1062).
 */
const SITEMAP_SECONDS = 600;

/** An organiser's logo is shown only from an address a browser will load without a warning. */
function safeLogo(logo: string | null): string | null {
  return logo !== null && URL.canParse(logo) && logo.startsWith('https://') ? logo : null;
}

/** What buyers browse: the listing, search, and the city, artist, venue and organiser pages. */
@Injectable()
export class DiscoveryService {
  constructor(
    private readonly search: ListingSearchRepository,
    private readonly pages: DiscoveryPagesRepository,
    private readonly media: MediaService,
    private readonly cache: JsonCache,
    private readonly budget: SearchBudget,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  private toCard(row: CardRow): PublicEventCard {
    const { placeSlug, placeName, placeNameNe, fromPriceMinor, fromPaidPriceMinor, currency } = row;
    const money = (amountMinor: number | null) =>
      amountMinor === null ? null : { amountMinor, currency };

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      summary: row.summary,
      venueName: row.venueName,
      city: placeName ?? row.city,
      timezone: row.timezone,
      coverImageUrl: this.media.publicUrlIn(row.organizationId, row.coverImageId),
      organiserName: row.organiserName,
      organiserSlug: row.organiserSlug,
      category: row.category,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      place:
        placeSlug && placeName && placeNameNe
          ? { slug: placeSlug, name: placeName, nameNe: placeNameNe }
          : null,
      fromPrice: money(fromPriceMinor),
      // Only beside a free ticket: otherwise it would only repeat `fromPrice`.
      fromPaidPrice: fromPriceMinor === 0 ? money(fromPaidPriceMinor) : null,
      featured: row.featured,
    };
  }

  /**
   * A page of the listing. One more row than asked for says whether there is a next page, so no
   * count runs. The featured shelf falls back to the soonest events while staff have chosen none.
   */
  /**
   * The listing or a search, kept for everyone who asks the same, half a minute unless
   * `DISCOVERY_CACHE_SECONDS` says otherwise, short beside the storefront's own minute so a
   * taken-down event leaves search about as fast as before (decision 1062). A text search the cache doesn't hold takes from the platform's budget for the second,
   * and says search is busy once that is spent.
   */
  list(search: PublicEventSearch): Promise<PublicEventList> {
    return this.cache.remember({
      name: 'discovery:list',
      of: search,
      seconds: this.env.get('DISCOVERY_CACHE_SECONDS'),
      schema: publicEventListSchema,
      compute: async () => {
        if (search.q !== undefined && search.q !== '' && !(await this.budget.take())) {
          throw new SearchBusyError();
        }

        return this.listNow(search);
      },
    });
  }

  private async listNow({
    cursor,
    limit,
    featured,
    ...filters
  }: PublicEventSearch): Promise<PublicEventList> {
    const now = this.clock.now();

    if (featured) {
      const chosen = await this.search.featured(now, Math.min(limit, FEATURED_LIMIT));

      if (chosen.length > 0) {
        return { items: chosen.map((row) => this.toCard(row)), nextCursor: null };
      }
    }

    const after = cursor === undefined ? null : decodeCursor(cursor);
    const rows = await this.search.search(now, { ...filters, after, limit: limit + 1 });
    const page = rows.slice(0, limit);
    const last = page.at(-1);

    return {
      items: page.map((row) => this.toCard(row)),
      nextCursor:
        rows.length > limit && last ? encodeCursor({ startsAt: last.startsAt, id: last.id }) : null,
    };
  }

  async cities(): Promise<PublicCityList> {
    return { items: await this.pages.cities(this.clock.now()) };
  }

  async city(slug: string): Promise<PublicCity> {
    const city = await this.pages.city(this.clock.now(), slug);

    if (!city) {
      throw new CityNotFoundError();
    }

    return city;
  }

  async artist(slug: string): Promise<PublicArtist> {
    const artist = await this.pages.artist(this.clock.now(), slug);

    if (!artist) {
      throw new ArtistNotFoundError();
    }

    return artist;
  }

  async venue(slug: string): Promise<PublicVenue> {
    const row = await this.pages.venue(this.clock.now(), slug);

    if (!row) {
      throw new VenueNotFoundError();
    }

    const { placeSlug, placeName, placeNameNe, ...venue } = row;

    return { ...venue, place: { slug: placeSlug, name: placeName, nameNe: placeNameNe } };
  }

  async organizer(slug: string): Promise<PublicOrganizer> {
    const row = await this.pages.organizer(this.clock.now(), slug);

    if (!row) {
      throw new OrganizerNotFoundError();
    }

    const { logo, ...organizer } = row;

    return { ...organizer, logoUrl: safeLogo(logo) };
  }

  /** Kept for ten minutes for every caller, as a crawler asks for it often (decision 1062). */
  sitemap(): Promise<PublicSitemap> {
    return this.cache.remember({
      name: 'discovery:sitemap',
      of: null,
      seconds: this.env.get('DISCOVERY_CACHE_SECONDS') === 0 ? 0 : SITEMAP_SECONDS,
      schema: publicSitemapSchema,
      compute: async () => {
        const { artists, venues } = await this.pages.sitemap(this.clock.now());
        const toPage = ({ slug, updatedAt }: SitemapRow) => ({
          slug,
          updatedAt: updatedAt.toISOString(),
        });

        return { artists: artists.map(toPage), venues: venues.map(toPage) };
      },
    });
  }

  /** The event page's links to its city, venue, lineup and organiser. */
  eventPlaces(eventId: string): Promise<EventPlaces> {
    return this.pages.eventPlaces(eventId);
  }
}
