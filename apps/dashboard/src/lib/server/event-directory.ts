import { getApiClient, listEvents } from '@mela/api-client';
import { eventListSchema, type ListEventsQuery } from '@mela/contracts';
import { formatLongDate } from '@mela/i18n';
import { cache } from 'react';

import type { SidebarEvent } from '../sidebar-event';

import { getCookie } from './request-cookie';

export async function getEvents(organizationId: string, query: ListEventsQuery) {
  const events = await listEvents(getApiClient(), await getCookie(), organizationId, query);

  return eventListSchema.parse(events);
}

const EVENT_DIRECTORY_LIMIT = 100;

/**
 * The newest events by start date, archived ones left out. The sidebar, the event filters and
 * Finance's names all read this one list, so a page asks for it once (doc 14, decision 286).
 */
export const getEventDirectory = cache(async (organizationId: string) => {
  const { items } = await getEvents(organizationId, {
    page: 1,
    pageSize: EVENT_DIRECTORY_LIMIT,
    sort: 'startsAt',
    dir: 'desc',
  });

  return items;
});

/** The directory as filter options, by name. */
export async function getEventOptions(organizationId: string) {
  return (await getEventDirectory(organizationId))
    .map(({ id, name }) => ({ value: id, label: name }))
    .toSorted((first, second) => first.label.localeCompare(second.label, 'en-GB'));
}

/** Enough for the sidebar's picker. Formatted here, because browsers name timezones differently. */
export async function getSidebarEvents(organizationId: string): Promise<SidebarEvent[]> {
  return (await getEventDirectory(organizationId))
    .toSorted((first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt))
    .map(({ id, slug, name, status, startsAt, timezone, coverImageUrl }) => ({
      id,
      slug,
      name,
      status,
      startsAt,
      startsLabel: formatLongDate(startsAt, { timeZone: timezone }),
      coverImageUrl,
    }));
}
