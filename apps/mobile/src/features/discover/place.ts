import type { PublicCity } from '@mela/contracts';
import { getCalendars } from 'expo-localization';
import { z } from 'zod';

import type { EventQuery } from '../../shared/public-events';

/**
 * Where Discover looks (decision 1038): one city Mela lists events in, everywhere, or every
 * listed event outside Nepal, for Nepalis abroad (the listing's `abroad`, decision 525).
 */
export const placeSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('city'),
    slug: z.string(),
    name: z.string(),
    nameNe: z.string(),
    timezone: z.string(),
  }),
  z.object({ kind: z.literal('everywhere') }),
  z.object({ kind: z.literal('abroad') }),
]);

export type Place = z.infer<typeof placeSchema>;

export const EVERYWHERE: Place = { kind: 'everywhere' };

/** The phone's own zone, as its settings name it. */
export function deviceTimeZone(): string {
  // The first calendar the phone names, if it names any.
  return getCalendars().at(0)?.timeZone ?? 'UTC';
}

/**
 * Where a phone starts before its owner chooses: the busiest listed city in the phone's own time
 * zone, so a phone in Kathmandu opens on Kathmandu and one in London on London, with no location
 * permission asked. Everywhere when no listed city shares the zone.
 */
export function defaultPlace(cities: readonly PublicCity[], timeZone: string): Place {
  const local = cities
    .filter((city) => city.timezone === timeZone && city.upcomingCount > 0)
    .sort((a, b) => b.upcomingCount - a.upcomingCount)[0];

  return local
    ? {
        kind: 'city',
        slug: local.slug,
        name: local.name,
        nameNe: local.nameNe,
        timezone: local.timezone,
      }
    : EVERYWHERE;
}

/** The place as the listing asks for it. */
export function placeQuery(place: Place): EventQuery {
  switch (place.kind) {
    case 'city':
      return { city: place.slug };
    case 'abroad':
      return { abroad: 'true' };
    case 'everywhere':
      return {};
  }
}

/** Where a day starts for the date chips: the city's own zone, else the phone's. */
export function placeTimeZone(place: Place, phone: string = deviceTimeZone()): string {
  return place.kind === 'city' ? place.timezone : phone;
}

/**
 * Staff's featured shelf is one list for all of Mela, whatever else is asked (decision 787), so a
 * city keeps only its own of it, and outside Nepal, where a card names no country, none.
 */
export function featuredIn<Card extends { place: { slug: string } | null }>(
  place: Place,
  cards: readonly Card[],
): Card[] {
  switch (place.kind) {
    case 'everywhere':
      return [...cards];
    case 'city':
      return cards.filter((card) => card.place?.slug === place.slug);
    case 'abroad':
      return [];
  }
}
