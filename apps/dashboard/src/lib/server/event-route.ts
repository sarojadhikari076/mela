import { roleCan, type EventView, type Membership } from '@mela/contracts';
import type { Route } from 'next';
import { notFound, redirect } from 'next/navigation';

import type { EventSubject } from '../event-subject';
import type { ListQuery } from '../list-params';

import { getActiveMembership, getEvent, getEventReadiness } from './session';

/** What the event's actions need, for the shell's event menu and the overview header (decision 891). */
export async function getEventSubject(
  organization: Membership,
  event: EventView,
): Promise<EventSubject> {
  return {
    organizationId: organization.id,
    event,
    readiness: await getEventReadiness(organization.id, event.id),
    canEdit: roleCan(organization.role, 'write', 'Event'),
    publicUrl: `${process.env.WEB_URL ?? ''}/e/${event.slug}`,
  };
}

/** Every page and layout under /events/[eventSlug] is handed this. */
export type EventRouteProps = { params: Promise<{ eventSlug: string }> };

/** The same, for one with a filtered, sorted, paged list on it. */
export type EventListRouteProps = EventRouteProps & { searchParams: Promise<ListQuery> };

/** An event's web address, or its id from a link made before addresses were used. */
const EVENT_PARAM = /^[\da-z]+(?:-[\da-z]+)*$/;

/**
 * The event a page under /events/[eventSlug] is about. Old links by id still work, and move to the
 * address, so what's in the bar is always the one to share. `page` is the part after the event, and
 * only pages pass it: a layout can't see which page it wraps, and would send them all to the overview.
 */
export async function requireEvent(param: string, page?: string) {
  if (!EVENT_PARAM.test(param)) {
    redirect('/bad-request');
  }

  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, param));

  if (!organization || !event) {
    notFound();
  }

  if (page !== undefined && event.slug !== param) {
    redirect(`/events/${event.slug}${page}` as Route);
  }

  return { organization, event };
}
