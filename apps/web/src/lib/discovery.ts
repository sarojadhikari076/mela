import {
  getApiClient,
  getArtist as fetchArtist,
  getCity as fetchCity,
  getOrganizer as fetchOrganizer,
  getSitemapPages as fetchSitemapPages,
  getVenue as fetchVenue,
  listCities,
  listPublicEvents,
  type PublicEventQuery,
} from '@mela/api-client';
import {
  publicArtistSchema,
  publicCityListSchema,
  publicCitySchema,
  publicEventListSchema,
  publicOrganizerSchema,
  publicSitemapSchema,
  publicVenueSchema,
} from '@mela/contracts';
import type {
  PublicArtist,
  PublicCity,
  PublicEventList,
  PublicOrganizer,
  PublicSitemap,
  PublicVenue,
} from '@mela/contracts';
import { cacheLife, cacheTag } from 'next/cache';
import type { z } from 'zod';

/**
 * Everything discovery reads, cached for a minute at most (decision 118): a listing, a search, a
 * page. A read the API can't answer throws, so it is never cached; the page catches it and says
 * so (PERF-1). Each is tagged so a later revalidation call has something to name, though none is made
 * today. A page that isn't there is kept for less, so one that has just been listed doesn't stay
 * missing. Every call is keyed by its arguments, so `?q=pokh` and `?q=pokha` are two entries.
 */
const FOUND = { stale: 30, revalidate: 60, expire: 300 };
const MISSING = { stale: 5, revalidate: 10, expire: 30 };

export async function getEvents(query: PublicEventQuery): Promise<PublicEventList> {
  'use cache';

  cacheTag('events');
  cacheLife(FOUND);

  return publicEventListSchema.parse(await listPublicEvents(getApiClient(), query));
}

export async function getCities(): Promise<PublicCity[]> {
  'use cache';

  cacheTag('cities');
  cacheLife(FOUND);

  return publicCityListSchema.parse(await listCities(getApiClient())).items;
}

/** One page's subject, or null. The generated client types some fields loosely, so it's parsed. */
async function onePage<Schema extends z.ZodType>(
  schema: Schema,
  read: () => Promise<unknown>,
): Promise<z.infer<Schema> | null> {
  const found = await read();
  const isFound = found !== null && found !== undefined;

  cacheLife(isFound ? FOUND : MISSING);

  return isFound ? schema.parse(found) : null;
}

export async function getCity(slug: string): Promise<PublicCity | null> {
  'use cache';

  cacheTag(`city:${slug}`);

  return onePage(publicCitySchema, () => fetchCity(getApiClient(), slug));
}

export async function getArtist(slug: string): Promise<PublicArtist | null> {
  'use cache';

  cacheTag(`artist:${slug}`);

  return onePage(publicArtistSchema, () => fetchArtist(getApiClient(), slug));
}

export async function getVenue(slug: string): Promise<PublicVenue | null> {
  'use cache';

  cacheTag(`venue:${slug}`);

  return onePage(publicVenueSchema, () => fetchVenue(getApiClient(), slug));
}

export async function getOrganizer(slug: string): Promise<PublicOrganizer | null> {
  'use cache';

  cacheTag(`organizer:${slug}`);

  return onePage(publicOrganizerSchema, () => fetchOrganizer(getApiClient(), slug));
}

/** The artist and venue pages with something on, for the sitemap. */
export async function getSitemapPages(): Promise<PublicSitemap> {
  'use cache';

  cacheTag('sitemap');
  cacheLife(FOUND);

  return publicSitemapSchema.parse(await fetchSitemapPages(getApiClient()));
}

/** A listing, or null when the API couldn't answer, for a page that says so instead of failing. */
export async function tryEvents(query: PublicEventQuery): Promise<PublicEventList | null> {
  try {
    return await getEvents(query);
  } catch {
    return null;
  }
}
