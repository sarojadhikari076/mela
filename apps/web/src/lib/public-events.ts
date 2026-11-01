import { getPublicAvailability, getPublicEvent as fetchPublicEvent } from '@ticketpulse/api-client';
import { publicAvailabilitySchema, publicEventSchema } from '@ticketpulse/contracts';
import type { PublicAvailability, PublicEvent, PublicTicket } from '@ticketpulse/contracts';
import { formatDateTime, formatMoney } from '@ticketpulse/i18n';
import {
  REFUND_POLICY_LABELS,
  type EventPageContent,
  type EventPageSection,
} from '@ticketpulse/ui';
import { cacheLife, cacheTag } from 'next/cache';
import { connection } from 'next/server';
import { cache } from 'react';

import { getApiClient } from './api';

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

/** Once per request, however many parts of the page ask. Never cached across buyers. */
export const getAvailability = cache(async (slug: string): Promise<PublicAvailability | null> => {
  await connection();

  const availability = await getPublicAvailability(getApiClient(), slug);

  return availability && publicAvailabilitySchema.parse(availability);
});

function describeRefunds({ refundPolicy, refundPolicyDetails }: PublicEvent): string {
  if (refundPolicy === null) {
    return 'Ask the organiser';
  }

  return refundPolicy === 'CUSTOM' ? refundPolicyDetails : REFUND_POLICY_LABELS[refundPolicy];
}

export function toPageContent(event: PublicEvent): EventPageContent {
  const { name, summary, description, coverImageUrl, logoImageUrl, venueName, minimumAge } = event;

  return {
    name,
    summary,
    description,
    coverImageUrl,
    logoImageUrl,
    organiser: event.organiserName,
    when: formatDateTime(event.startsAt, { timeZone: event.timezone }),
    venue: venueName,
    address: [event.venueAddress, event.city].filter((part) => part !== '').join(', '),
    facts: [
      { label: 'Age', value: minimumAge === null ? 'All ages' : `${String(minimumAge)} and over` },
      { label: 'Refunds', value: describeRefunds(event) },
    ],
  };
}

function describeState({ state, salesStartsAt }: PublicTicket, timeZone: string): string | null {
  switch (state) {
    case 'ON_SALE':
      return null;
    case 'NOT_YET':
      return salesStartsAt
        ? `On sale ${formatDateTime(salesStartsAt, { timeZone })}`
        : 'Not on sale yet';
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

export function displayPrice(price: PublicAvailability['fromPrice']): string | null {
  return price && (price.amountMinor === 0 ? 'Free' : formatMoney(price));
}

export function toSections(
  { categories }: PublicAvailability,
  timeZone: string,
): EventPageSection[] {
  return categories.map(({ name, tickets }) => ({
    title: name,
    tickets: tickets.map((ticket) => ({
      id: ticket.id,
      name: ticket.name,
      description: ticket.description,
      price: `${ticket.isMinimum ? 'From ' : ''}${displayPrice(ticket.price) ?? ''}`,
      note:
        [
          describeState(ticket, timeZone),
          ticket.minimumAge === null ? null : `${String(ticket.minimumAge)} and over`,
        ]
          .filter((part) => part !== null)
          .join(' · ') || null,
    })),
  }));
}
