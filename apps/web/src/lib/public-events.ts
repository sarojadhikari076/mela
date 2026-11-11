import {
  getApiClient,
  getPublicAvailability,
  getPublicEvent as fetchPublicEvent,
  listPublicEvents,
} from '@mela/api-client';
import {
  googleCalendarUrl,
  publicAvailabilitySchema,
  publicEventListSchema,
  publicEventSchema,
} from '@mela/contracts';
import type {
  Language,
  PublicAvailability,
  PublicEvent,
  PublicEventCard,
  PublicTicket,
} from '@mela/contracts';
import { formatEventWhen, formatMoney } from '@mela/i18n';
import type { EventPageContent, EventPageSection, EventPageTicket } from '@mela/ui';
import { cacheLife, cacheTag } from 'next/cache';
import { connection } from 'next/server';
import type { getTranslations } from 'next-intl/server';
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

/** The event page's messages, as `getTranslations('event')` gives them (decision 440). */
export type EventMessages = Awaited<ReturnType<typeof getTranslations<'event'>>>;

/** What every piece of the page is written with: its messages, and the language for dates. */
export type EventWording = { t: EventMessages; language: Language };

/** When, in the page's language, with Nepal's date beside it for an event there (decision 439). */
function when(value: string, timeZone: string, language: Language): string {
  return formatEventWhen(value, { timeZone, language });
}

/** The organiser's own words for a policy of their own; ours, in the page's language, otherwise. */
function refundPolicyOf({ refundPolicy, refundPolicyDetails }: PublicEvent, t: EventMessages) {
  if (refundPolicy === null) {
    return t('refundPolicy.ASK');
  }

  return refundPolicy === 'CUSTOM' ? refundPolicyDetails : t(`refundPolicy.${refundPolicy}`);
}

export function toPageContent(event: PublicEvent, { t, language }: EventWording): EventPageContent {
  const { name, summary, description, coverImageUrl, logoImageUrl, venueName, minimumAge } = event;

  const location = [venueName, event.venueAddress, event.city].filter(Boolean).join(', ');

  return {
    name,
    summary,
    description,
    coverImageUrl,
    logoImageUrl,
    organiser: event.organiserName,
    when: when(event.startsAt, event.timezone, language),
    venue: venueName,
    address: [event.venueAddress, event.city].filter((part) => part !== '').join(', '),
    facts: [
      {
        label: t('age'),
        value: minimumAge === null ? t('allAges') : t('ageAndOver', { age: minimumAge }),
      },
      { label: t('refunds'), value: refundPolicyOf(event, t) },
    ],
    links: [
      {
        label: t('addToCalendar'),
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
        label: t('directions'),
        href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`,
      },
    ],
  };
}

/** Why it can't be bought now. A ticket on sale has no such reason. */
function availabilityOf({ state }: PublicTicket, t: EventMessages): string | null {
  return state === 'ON_SALE' ? null : t(`state.${state}`);
}

function noteOf(ticket: PublicTicket, timeZone: string, { t, language }: EventWording) {
  const { state, salesStartsAt, minimumAge } = ticket;
  const parts = [
    state === 'NOT_YET' && salesStartsAt
      ? t('onSaleFrom', { when: when(salesStartsAt, timeZone, language) })
      : null,
    minimumAge === null ? null : t('ageAndOver', { age: minimumAge }),
  ];

  return parts.filter((part) => part !== null).join(' · ') || null;
}

export function displayPrice(
  price: PublicAvailability['fromPrice'],
  t: EventMessages,
): string | null {
  return price && (price.amountMinor === 0 ? t('free') : formatMoney(price));
}

function toRow(ticket: PublicTicket, timeZone: string, wording: EventWording): EventPageTicket {
  const price = displayPrice(ticket.price, wording.t) ?? '';

  return {
    id: ticket.id,
    name: ticket.name,
    description: ticket.description,
    price: ticket.isMinimum ? wording.t('from', { price }) : price,
    note: noteOf(ticket, timeZone, wording),
    availability: availabilityOf(ticket, wording.t),
  };
}

export function toSections(
  { categories }: PublicAvailability,
  timeZone: string,
  wording: EventWording,
): EventPageSection[] {
  return categories.map(({ name, tickets }) => ({
    title: name,
    tickets: tickets.map((ticket) => toRow(ticket, timeZone, wording)),
  }));
}

export function toAddOnRows(
  { addOns }: PublicAvailability,
  timeZone: string,
  wording: EventWording,
): EventPageTicket[] {
  return addOns.map((addOn) => toRow(addOn, timeZone, wording));
}
