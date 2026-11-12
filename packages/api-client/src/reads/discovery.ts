import { REQUEST_TIMEOUT_MS, unlessMissing, type ApiClient } from '../client.js';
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

/** Returns null when the API can't be reached, so a page never fails over a list. */
export async function listPublicEvents(
  client: ApiClient,
  query: PublicEventQuery = {},
): Promise<PublicEventListDtoOutput | null> {
  try {
    const { data } = await publicDiscoveryControllerList({ client, query, signal: signal() });

    return data ?? null;
  } catch {
    return null;
  }
}

/** Returns null when the API can't be reached, so "Browse by city" is simply left out. */
export async function listCities(client: ApiClient): Promise<PublicCityListDtoOutput | null> {
  try {
    const { data } = await publicDiscoveryControllerCities({ client, signal: signal() });

    return data ?? null;
  } catch {
    return null;
  }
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

/** Returns null when the API can't be reached, so the sitemap still lists everything else. */
export async function getSitemapPages(client: ApiClient): Promise<PublicSitemapDtoOutput | null> {
  try {
    const { data } = await publicDiscoveryControllerSitemap({ client, signal: signal() });

    return data ?? null;
  } catch {
    return null;
  }
}
