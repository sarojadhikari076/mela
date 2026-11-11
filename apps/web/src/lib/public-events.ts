import {
  getApiClient,
  getPublicAvailability,
  getPublicEvent as fetchPublicEvent,
  listPublicEvents,
} from '@mela/api-client';
import {
  describeRefundPolicy,
  googleCalendarUrl,
  publicAvailabilitySchema,
  publicEventListSchema,
  publicEventSchema,
} from '@mela/contracts';
import type {
  PublicAvailability,
  PublicEvent,
  PublicEventCard,
  PublicTicket,
} from '@mela/contracts';
import { formatDateTime, formatMoney, withBikramSambat } from '@mela/i18n';
import type { EventPageContent, EventPageSection, EventPageTicket } from '@mela/ui';
import { cacheLife, cacheTag } from 'next/cache';
import { connection } from 'next/server';
import { cache } from 'react';

/**
 * A minute at most, so an edit shows soon without calling the API on every view. An unknown slug
 * is kept for less, so a page that's just been published doesn't stay missing. See decision 118.
 */
export async function getPublicEvent(slug: string): Promise<PublicEvent | null> {
  'use cache';

  cacheTag(`event:${slug}`);

  const event = await fetchPublicEvent(getApiClient(), slug);

  cacheLife(
    event ? { stale: 30, revalidate: 60, expire: 300 } : { stale: 5, revalidate: 10, expire: 30 },
  );

  // The generated client types a plain nullable string as unknown.
  return event && publicEventSchema.parse(event);
}

/** A minute at most, like an event's page. An empty list here isn't worth an error. */
export async function getUpcomingEvents(): Promise<PublicEventCard[]> {
  'use cache';

  cacheLife({ stale: 30, revalidate: 60, expire: 300 });

  const events = await listPublicEvents(getApiClient());

  return events ? publicEventListSchema.parse(events).items : [];
}

/** Once per request, however many parts of the page ask. Never cached across buyers. */
export const getAvailability = cache(async (slug: string): Promise<PublicAvailability | null> => {
  await connection();

  const availability = await getPublicAvailability(getApiClient(), slug);

  return availability && publicAvailabilitySchema.parse(availability);
});

export function toPageContent(event: PublicEvent): EventPageContent {
  const { name, summary, description, coverImageUrl, logoImageUrl, venueName, minimumAge } = event;

  const location = [venueName, event.venueAddress, event.city].filter(Boolean).join(', ');

  return {
    name,
    summary,
    description,
    coverImageUrl,
    logoImageUrl,
    organiser: event.organiserName,
    when: withBikramSambat(
      formatDateTime(event.startsAt, { timeZone: event.timezone }),
      event.startsAt,
      { timeZone: event.timezone },
    ),
    venue: venueName,
    address: [event.venueAddress, event.city].filter((part) => part !== '').join(', '),
    facts: [
      { label: 'Age', value: minimumAge === null ? 'All ages' : `${String(minimumAge)} and over` },
      { label: 'Refunds', value: describeRefundPolicy(event) },
    ],
    links: [
      {
        label: 'Add to calendar',
        href: googleCalendarUrl({
          id: event.id,
          title: name,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          location,
          description: summary,
          url: '',
        }),
      },
      {
        label: 'Get directions',
        href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`,
      },
    ],
  };
}

/** Why it can't be bought now. A ticket on sale has no such reason. */
function availabilityOf({ state }: PublicTicket): string | null {
  switch (state) {
    case 'ON_SALE':
      return null;
    case 'NOT_YET':
      return 'Coming soon';
    case 'NEXT_RELEASE':
      return 'Next release';
    case 'PAUSED':
      return 'Sales paused';
    case 'SOLD_OUT':
      return 'Sold out';
    case 'ENDED':
      return 'Sales ended';
  }
}

function noteOf({ state, salesStartsAt, minimumAge }: PublicTicket, timeZone: string) {
  const parts = [
    state === 'NOT_YET' && salesStartsAt
      ? `On sale ${formatDateTime(salesStartsAt, { timeZone })}`
      : null,
    minimumAge === null ? null : `${String(minimumAge)} and over`,
  ];

  return parts.filter((part) => part !== null).join(' · ') || null;
}

export function displayPrice(price: PublicAvailability['fromPrice']): string | null {
  return price && (price.amountMinor === 0 ? 'Free' : formatMoney(price));
}

function toRow(ticket: PublicTicket, timeZone: string): EventPageTicket {
  return {
    id: ticket.id,
    name: ticket.name,
    description: ticket.description,
    price: `${ticket.isMinimum ? 'From ' : ''}${displayPrice(ticket.price) ?? ''}`,
    note: noteOf(ticket, timeZone),
    availability: availabilityOf(ticket),
  };
}

export function toSections(
  { categories }: PublicAvailability,
  timeZone: string,
): EventPageSection[] {
  return categories.map(({ name, tickets }) => ({
    title: name,
    tickets: tickets.map((ticket) => toRow(ticket, timeZone)),
  }));
}

export function toAddOnRows({ addOns }: PublicAvailability, timeZone: string): EventPageTicket[] {
  return addOns.map((addOn) => toRow(addOn, timeZone));
}
