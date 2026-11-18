import type { Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { CRUMB_LABELS, eventFromPath } from '../../lib/navigation';
import { getBooking } from '../../lib/server/bookings';
import { getActiveMembership, getEvent } from '../../lib/server/session';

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

/** The name an event or a booking goes by, where this segment is one; null for a fixed page. */
async function recordName(organizationId: string, segments: string[], index: number) {
  const segment = segments[index] ?? '';

  if (isEventSegment(segments, index)) {
    return (await getEvent(organizationId, segment))?.name ?? null;
  }

  if (isBookingSegment(segments, index)) {
    return (await getBooking(organizationId, segment).catch(() => null))?.familyName ?? null;
  }

  return null;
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
      const name = organization ? await recordName(organization.id, segments, index) : null;
      const word = CRUMB_LABELS[segment];
      const isLast = index === segments.length - 1;

      return {
        label: name ?? (word ? t(word) : segment),
        href: isLast ? undefined : (`/${segments.slice(0, index + 1).join('/')}` as Route),
      };
    }),
  );

  return <PageBreadcrumbs items={items.slice(from)} />;
}
