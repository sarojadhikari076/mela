import type {
  Language,
  PublicArtist,
  PublicEventCard,
  PublicOrganizer,
  PublicVenue,
} from '@mela/contracts';

import { toScriptJson } from './event-structured-data';
import { schemaTypeOf } from './schema-types';
import { siteUrl } from './site';

/** A page's full address in a language: English as it always was, Nepali under `/ne`. */
function absoluteUrl(path: string, language: Language): string {
  return `${siteUrl()}${language === 'en' ? '' : `/${language}`}${path}`;
}

/** The events on a page, as a list a search engine can read in order. */
export function listStructuredData(events: PublicEventCard[], language: Language) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: events.map((event, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: absoluteUrl(`/e/${event.slug}`, language),
      name: event.name,
    })),
  };
}

export function venueStructuredData(venue: PublicVenue, language: Language) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Place',
    name: venue.name,
    url: absoluteUrl(`/venues/${venue.slug}`, language),
    address: {
      '@type': 'PostalAddress',
      streetAddress: venue.address,
      addressLocality: language === 'ne' ? venue.place.nameNe : venue.place.name,
    },
  };
}

/**
 * An artist as a Person. Many are bands, which schema.org would call a MusicGroup, but Mela doesn't
 * know which an artist is, and Person is what search engines read for a performer.
 */
export function artistStructuredData(
  artist: PublicArtist,
  events: PublicEventCard[],
  language: Language,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: artist.name,
    url: absoluteUrl(`/artists/${artist.slug}`, language),
    performerIn: events.map((event) => ({
      '@type': schemaTypeOf(event.category),
      name: event.name,
      startDate: event.startsAt,
      url: absoluteUrl(`/e/${event.slug}`, language),
    })),
  };
}

export function organizerStructuredData(organizer: PublicOrganizer, language: Language) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: organizer.name,
    url: absoluteUrl(`/o/${organizer.slug}`, language),
    ...(organizer.about && { description: organizer.about }),
    ...(organizer.logoUrl && { logo: organizer.logoUrl }),
    ...(organizer.links.length > 0 && { sameAs: organizer.links }),
  };
}

export type StructuredDataProps = { data: unknown };

export function StructuredData({ data }: StructuredDataProps) {
  return (
    <script dangerouslySetInnerHTML={{ __html: toScriptJson(data) }} type="application/ld+json" />
  );
}
