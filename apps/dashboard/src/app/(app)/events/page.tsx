import { EVENT_EDITOR_ROLES, listEventsQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { EventsBrowser } from '../../../components/events/events-browser';
import { EVENTS_VIEW_COOKIE } from '../../../lib/event-view';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { getActiveMembership, getEvents, getSalesByEvent } from '../../../lib/server/session';
import { ListPage } from '../../../shared/data/list-page';
import { ListScope } from '../../../shared/data/list-scope';
import { PageHeader } from '../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Events · TicketPulse' };

type DatePartArgs = { startsAt: string; timezone: string };

function datePart(
  { startsAt, timezone }: DatePartArgs,
  option: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat('en-GB', { ...option, timeZone: timezone }).format(
    new Date(startsAt),
  );
}

export type EventsPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function EventsPage({ searchParams }: EventsPageProps) {
  const organization = await getActiveMembership();

  if (!organization) {
    redirect('/organizations/new');
  }

  const query = readListParams(listEventsQuerySchema, await searchParams);
  const [events, sales, cookieStore] = await Promise.all([
    getEvents(organization.id, query),
    getSalesByEvent(organization.id),
    cookies(),
  ]);
  const salesOf = new Map(sales?.items.map((row) => [row.eventId, row]));

  return (
    <ListPage>
      <PageHeader title="Events" description="Create events and manage their tickets." />
      <ListScope>
        <EventsBrowser
          canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
          defaultView={cookieStore.get(EVENTS_VIEW_COOKIE)?.value === 'table' ? 'table' : 'cards'}
          isFiltered={Boolean(query.q ?? query.status)}
          organizationId={organization.id}
          page={{
            ...events,
            items: events.items.map((event) => ({
              ...event,
              startsLabel: formatDateTime(event.startsAt, { timeZone: event.timezone }),
              dayLabel: datePart(event, { day: 'numeric' }),
              monthLabel: datePart(event, { month: 'short' }),
              sales: salesOf.get(event.id) ?? null,
            })),
          }}
          showSales={sales !== null}
        />
      </ListScope>
    </ListPage>
  );
}
