import {
  publicDiscoveryControllerArtist,
  publicDiscoveryControllerCities,
  publicDiscoveryControllerCity,
  publicDiscoveryControllerList,
  publicDiscoveryControllerOrganizer,
  publicDiscoveryControllerVenue,
  publicEventsControllerAvailability,
  publicEventsControllerFind,
  type PublicEventQuery,
} from '@mela/api-client';
import {
  publicArtistSchema,
  publicAvailabilitySchema,
  publicCityListSchema,
  publicCitySchema,
  publicEventListSchema,
  publicEventSchema,
  publicOrganizerSchema,
  publicVenueSchema,
} from '@mela/contracts';
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { api } from './session';

/** The listing's question, as the API takes it: every filter optional (decision 525). */
export type EventQuery = Omit<PublicEventQuery, 'cursor' | 'limit'>;

/** Gone, or never listed: the API answers 404 alike, and a screen says so rather than retrying. */
export class NotListed extends Error {
  constructor(what: string) {
    super(`${what} isn’t listed`);
    this.name = 'NotListed';
  }
}

type Answer = { data?: unknown; response?: Response };

/** The answer's body, or why there is none: a 404 is `NotListed`, anything else an error. */
function bodyOf({ data, response }: Answer, what: string): unknown {
  if (response?.status === 404) {
    throw new NotListed(what);
  }

  if (!response?.ok) {
    throw new Error(`${what} answered ${String(response?.status ?? 'nothing')}`);
  }

  return data;
}

const noRetryWhenGone = (count: number, error: Error) => !(error instanceof NotListed) && count < 2;

/**
 * Listed events, a page at a time, soonest first (decision 525): one card an event at its next
 * date. Kept with the person's answers, so Discover opens with what it last showed.
 */
export function eventsQuery(query: EventQuery, limit = 20) {
  return infiniteQueryOptions({
    queryKey: ['public', 'events', query, limit],
    queryFn: async ({ pageParam }) =>
      publicEventListSchema.parse(
        bodyOf(
          await publicDiscoveryControllerList({
            client: api,
            query: { ...query, limit, ...(pageParam === null ? {} : { cursor: pageParam }) },
          }),
          'The listing',
        ),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: ({ nextCursor }) => nextCursor,
    staleTime: 60_000,
  });
}

/** The cities Mela lists events in, each with how many are still to come there. */
export const citiesQuery = queryOptions({
  queryKey: ['public', 'cities'],
  queryFn: async () =>
    publicCityListSchema.parse(
      bodyOf(await publicDiscoveryControllerCities({ client: api }), 'The cities'),
    ).items,
  staleTime: 60 * 60_000,
});

/** An event's page: what it is, when and where, and who's on (decision 526). */
export function eventQuery(slug: string) {
  return queryOptions({
    queryKey: ['public', 'event', slug],
    queryFn: async () =>
      publicEventSchema.parse(
        bodyOf(await publicEventsControllerFind({ client: api, path: { slug } }), 'The event'),
      ),
    retry: noRetryWhenGone,
    staleTime: 60_000,
  });
}

/**
 * What's on sale now, at live prices. Advisory, since the hold decides (doc 08), so it's read
 * afresh each time the page or the picker opens, and never kept past a few seconds.
 */
export function availabilityQuery(slug: string) {
  return queryOptions({
    queryKey: ['public', 'availability', slug],
    queryFn: async () =>
      publicAvailabilitySchema.parse(
        bodyOf(
          await publicEventsControllerAvailability({ client: api, path: { slug } }),
          'Availability',
        ),
      ),
    retry: noRetryWhenGone,
    staleTime: 5_000,
  });
}

/** Whose page: an organiser, an artist, a venue or a city, each with its listed events. */
export type ProfileKind = 'organiser' | 'artist' | 'venue' | 'city';

/** A profile's heading, the same shape whichever kind it is. */
export type Profile = {
  name: string;
  /** What sits under the name: an address, a country, or nothing. */
  detail: string;
  about: string;
  links: string[];
  logoUrl: string | null;
  upcomingCount: number;
  /** An organiser's own colour, which their page wears (decision 1080); null for anyone else. */
  brandColor: string | null;
};

async function readProfile(kind: ProfileKind, slug: string): Promise<Profile> {
  const path = { slug };

  switch (kind) {
    case 'organiser': {
      const organiser = publicOrganizerSchema.parse(
        bodyOf(await publicDiscoveryControllerOrganizer({ client: api, path }), 'The organiser'),
      );

      return { ...organiser, detail: '' };
    }
    case 'artist': {
      const artist = publicArtistSchema.parse(
        bodyOf(await publicDiscoveryControllerArtist({ client: api, path }), 'The artist'),
      );

      return { ...artist, detail: '', about: '', links: [], logoUrl: null, brandColor: null };
    }
    case 'venue': {
      const venue = publicVenueSchema.parse(
        bodyOf(await publicDiscoveryControllerVenue({ client: api, path }), 'The venue'),
      );

      return {
        ...venue,
        detail: [venue.address, venue.place.name].filter(Boolean).join(', '),
        about: '',
        links: [],
        logoUrl: null,
        brandColor: null,
      };
    }
    case 'city': {
      const city = publicCitySchema.parse(
        bodyOf(await publicDiscoveryControllerCity({ client: api, path }), 'The city'),
      );

      return { ...city, detail: '', about: '', links: [], logoUrl: null, brandColor: null };
    }
  }
}

export function profileQuery(kind: ProfileKind, slug: string) {
  return queryOptions({
    queryKey: ['public', kind, slug],
    queryFn: () => readProfile(kind, slug),
    retry: noRetryWhenGone,
    staleTime: 5 * 60_000,
  });
}

/** The listing's filter that keeps a profile's own events. */
export const PROFILE_FILTER = {
  organiser: 'organizer',
  artist: 'artist',
  venue: 'venue',
  city: 'city',
} as const satisfies Record<ProfileKind, keyof EventQuery>;
