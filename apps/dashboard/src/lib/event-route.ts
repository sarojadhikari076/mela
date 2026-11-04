import type { Route } from 'next';
import { notFound, redirect } from 'next/navigation';

import { getActiveMembership, getEvent } from './session';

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
