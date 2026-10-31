import { EVENT_EDITOR_ROLES, type EventView } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { EventsBrowser } from '../../../components/events/events-browser';
import { PageHeader } from '../../../components/shell/page-header';
import { TextLink } from '../../../components/text-link';
import { EVENTS_VIEW_COOKIE } from '../../../lib/event-view';
import { getActiveMembership, getEvents } from '../../../lib/session';

export const metadata: Metadata = { title: 'Events · TicketPulse' };

function datePart(event: EventView, option: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-GB', { ...option, timeZone: event.timezone }).format(
    new Date(event.startsAt),
  );
}

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const organization = await getActiveMembership();

  if (!organization) {
    redirect('/organizations/new');
  }

  const { cursor } = await searchParams;
  const [{ items, nextCursor }, cookieStore] = await Promise.all([
    getEvents(organization.id, cursor),
    cookies(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Events" description="Create events and manage their tickets." />

      <EventsBrowser
        canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
        defaultView={cookieStore.get(EVENTS_VIEW_COOKIE)?.value === 'table' ? 'table' : 'cards'}
        events={items.map((event) => ({
          ...event,
          startsLabel: formatDateTime(event.startsAt, { timeZone: event.timezone }),
          endsLabel: formatDateTime(event.endsAt, { timeZone: event.timezone }),
          dayLabel: datePart(event, { day: 'numeric' }),
          monthLabel: datePart(event, { month: 'short' }),
        }))}
        organizationId={organization.id}
      />

      {nextCursor && <TextLink href={`/events?cursor=${nextCursor}`}>Next page</TextLink>}
    </div>
  );
}
