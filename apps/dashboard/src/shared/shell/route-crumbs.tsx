import type { EventView, Membership } from '@mela/contracts';
import type { Route } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { eventCardFor, type EventCard } from '../../lib/event-card';
import { requestTime } from '../../lib/event-summary';
import { CRUMB_LABELS, eventFromPath } from '../../lib/navigation';
import { getBooking } from '../../lib/server/bookings';
import { getActiveMembership, getEvent, getPools, getTicketTypes } from '../../lib/server/session';

import { PageBreadcrumbs } from './page-breadcrumbs';

export type RouteCrumbsProps = {
  segments: string[];
  /** The first segment to show, where the ones before it only build the addresses. */
  from?: number;
};

const BOOKING_PAGES = new Set(['bookings', 'functions']);

const isEventSegment = (segments: string[], index: number) =>
  index === 1 && segments[0] === 'events' && eventFromPath(`/events/${segments[1] ?? ''}`) !== null;

const isBookingSegment = (segments: string[], index: number) =>
  index === 2 && segments[0] === 'venue' && BOOKING_PAGES.has(segments[1] ?? '');

/**
 * Who the event is, for its crumb's card on every page of it but the overview (decision 892).
 * The page has read the same event, pools and tickets, so these are the request's cached reads.
 */
async function eventCard(organization: Membership, event: EventView): Promise<EventCard> {
  const [pools, tickets, labels, summary, countdown, detail, language] = await Promise.all([
    getPools(organization.id, event.id).catch(() => []),
    getTicketTypes(organization.id, event.id).catch(() => []),
    getTranslations('eventLabels'),
    getTranslations('eventSummary'),
    getTranslations('countdown'),
    getTranslations('eventDetail'),
    getLocale(),
  ]);

  return eventCardFor({
    event,
    pools,
    tickets,
    now: requestTime(),
    language: language === 'ne' ? 'ne' : 'en',
    words: { labels, summary, countdown, detail },
  });
}

type Crumb = { label: string | null; event?: EventCard };

/** The name an event or a booking goes by, where this segment is one; null for a fixed page. */
async function recordCrumb(
  organization: Membership,
  segments: string[],
  index: number,
): Promise<Crumb> {
  const segment = segments[index] ?? '';

  if (isEventSegment(segments, index)) {
    const event = await getEvent(organization.id, segment);
    const isLast = index === segments.length - 1;

    return event
      ? { label: event.name, ...(!isLast && { event: await eventCard(organization, event) }) }
      : { label: null };
  }

  if (isBookingSegment(segments, index)) {
    return {
      label: (await getBooking(organization.id, segment).catch(() => null))?.familyName ?? null,
    };
  }

  return { label: null };
}

/**
 * The URL says where you are; only an event or a booking needs a lookup, and its page has made
 * the same one. The `@crumbs` slot names each section rather than using one catch-all at its root,
 * which would claim every URL in the app, sign-in included, and turn them into 404s.
 */
export async function RouteCrumbs({ segments, from = 0 }: RouteCrumbsProps) {
  const organization = await getActiveMembership();
  const t = await getTranslations('nav');

  const items = await Promise.all(
    segments.map(async (segment, index) => {
      const { label, event } = organization
        ? await recordCrumb(organization, segments, index)
        : { label: null, event: undefined };
      const word = CRUMB_LABELS[segment];
      const isLast = index === segments.length - 1;

      return {
        label: label ?? (word ? t(word) : segment),
        href: isLast ? undefined : (`/${segments.slice(0, index + 1).join('/')}` as Route),
        ...(event && { event }),
      };
    }),
  );

  return <PageBreadcrumbs items={items.slice(from)} />;
}
