import type { PublicAvailability, PublicEvent } from '@mela/contracts';

import { schemaTypeOf } from './schema-types';
import { siteUrl } from './site';

const SALE_STATUS = {
  OPEN: 'https://schema.org/EventScheduled',
  ENDED: 'https://schema.org/EventScheduled',
  CANCELLED: 'https://schema.org/EventCancelled',
} satisfies Record<PublicAvailability['saleStatus'], string>;

const MINOR_UNITS = 100;

/**
 * schema.org's Event, or its most specific kind (decision 530), so search results can show the
 * date, place, lineup and price. Called on each request,
 * because the status and the price mustn't lag behind what the page itself shows.
 */
export function eventStructuredData(
  event: PublicEvent,
  { saleStatus, fromPrice }: Pick<PublicAvailability, 'saleStatus' | 'fromPrice'>,
  url: string,
) {
  return {
    '@context': 'https://schema.org',
    '@type': schemaTypeOf(event.eventType),
    name: event.name,
    description: event.summary || event.description,
    startDate: event.startsAt,
    endDate: event.endsAt,
    eventStatus: SALE_STATUS[saleStatus],
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    url,
    // An event in Nepal is announced in both languages (decision 439).
    ...(event.timezone === 'Asia/Kathmandu' && { inLanguage: ['ne', 'en'] }),
    ...(event.coverImageUrl && { image: [event.coverImageUrl] }),
    location: {
      '@type': 'Place',
      name: event.venueName,
      ...(event.venue && { url: `${siteUrl()}/venues/${event.venue.slug}` }),
      address: {
        '@type': 'PostalAddress',
        streetAddress: event.venueAddress,
        addressLocality: event.city,
      },
    },
    organizer: {
      '@type': 'Organization',
      name: event.organiserName,
      url: `${siteUrl()}/o/${event.organiserSlug}`,
    },
    ...(event.lineup.length > 0 && {
      performer: event.lineup.map(({ slug, name }) => ({
        '@type': 'Person',
        name,
        url: `${siteUrl()}/artists/${slug}`,
      })),
    }),
    ...(saleStatus === 'OPEN' &&
      fromPrice && {
        offers: {
          '@type': 'Offer',
          url,
          price: (fromPrice.amountMinor / MINOR_UNITS).toFixed(2),
          priceCurrency: fromPrice.currency,
          availability: 'https://schema.org/InStock',
        },
      }),
  };
}

/** `<` can't appear inside the script tag, or a name holding `</script>` would end it early. */
export function toScriptJson(data: unknown): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}
