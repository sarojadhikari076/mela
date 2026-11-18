import { REQUEST_TIMEOUT_MS, required, unlessMissing, type ApiClient } from '../client.js';
import {
  publicDiscoveryControllerArtist,
  publicDiscoveryControllerCities,
  publicDiscoveryControllerCity,
  publicDiscoveryControllerList,
  publicDiscoveryControllerOrganizer,
  publicDiscoveryControllerSitemap,
  publicDiscoveryControllerVenue,
} from '../generated/sdk.gen.js';
import type {
  PublicArtistDtoOutput,
  PublicCityDtoOutput,
  PublicCityListDtoOutput,
  PublicDiscoveryControllerListData,
  PublicEventListDtoOutput,
  PublicOrganizerDtoOutput,
  PublicSitemapDtoOutput,
  PublicVenueDtoOutput,
} from '../generated/types.gen.js';

/** The listing's filters, as the storefront passes them on from its own address. */
export type PublicEventQuery = NonNullable<PublicDiscoveryControllerListData['query']>;

const signal = () => AbortSignal.timeout(REQUEST_TIMEOUT_MS);

/**
 * Each listing throws when the API can't answer, so a cache never keeps a failure as an empty list
 * (PERF-1). The page catches it outside the cache and says so.
 */
export async function listPublicEvents(
  client: ApiClient,
  query: PublicEventQuery = {},
): Promise<PublicEventListDtoOutput> {
  return required(
    'events',
    await publicDiscoveryControllerList({ client, query, signal: signal() }),
  );
}

export async function listCities(client: ApiClient): Promise<PublicCityListDtoOutput> {
  return required('cities', await publicDiscoveryControllerCities({ client, signal: signal() }));
}

/** Each returns null when there is no such page for buyers, which isn't a failure. */
export async function getCity(
  client: ApiClient,
  slug: string,
): Promise<PublicCityDtoOutput | null> {
  return unlessMissing(
    'the city',
    await publicDiscoveryControllerCity({ client, path: { slug }, signal: signal() }),
  );
}

export async function getArtist(
  client: ApiClient,
  slug: string,
): Promise<PublicArtistDtoOutput | null> {
  return unlessMissing(
    'the artist',
    await publicDiscoveryControllerArtist({ client, path: { slug }, signal: signal() }),
  );
}

export async function getVenue(
  client: ApiClient,
  slug: string,
): Promise<PublicVenueDtoOutput | null> {
  return unlessMissing(
    'the venue',
    await publicDiscoveryControllerVenue({ client, path: { slug }, signal: signal() }),
  );
}

export async function getOrganizer(
  client: ApiClient,
  slug: string,
): Promise<PublicOrganizerDtoOutput | null> {
  return unlessMissing(
    'the organiser',
    await publicDiscoveryControllerOrganizer({ client, path: { slug }, signal: signal() }),
  );
}

/** Throws when the API can't answer; the sitemap lists everything else without it. */
export async function getSitemapPages(client: ApiClient): Promise<PublicSitemapDtoOutput> {
  return required(
    'the sitemap',
    await publicDiscoveryControllerSitemap({ client, signal: signal() }),
  );
}
