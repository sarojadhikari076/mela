import { EmptyStateRoot, Heading, Paragraph } from '@heroui/react';
import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { ButtonLink } from '../../../components/button-link';
import { EventsTable } from '../../../components/events-table';
import { PageHeader } from '../../../components/shell/page-header';
import { TextLink } from '../../../components/text-link';
import { getActiveMembership, getEvents } from '../../../lib/session';

export const metadata: Metadata = { title: 'Events · TicketPulse' };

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
  const { items, nextCursor } = await getEvents(organization.id, cursor);
  const canCreate = EVENT_EDITOR_ROLES.includes(organization.role);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader title="Events" description="Create events and manage their tickets." />
        {canCreate && <ButtonLink href="/events/new">Create event</ButtonLink>}
      </div>

      {items.length > 0 ? (
        <EventsTable
          events={items.map((event) => ({
            ...event,
            startsLabel: formatDateTime(event.startsAt, { timeZone: event.timezone }),
          }))}
        />
      ) : (
        <EmptyStateRoot className="flex flex-col items-center gap-1 rounded-3xl border border-separator px-6 py-16 text-center">
          <Heading level={2} className="text-lg">
            No events yet
          </Heading>
          <Paragraph size="sm" className="text-muted">
            {canCreate
              ? 'Create your first event to start selling tickets.'
              : 'Events will appear here once someone creates one.'}
          </Paragraph>
        </EmptyStateRoot>
      )}

      {nextCursor && <TextLink href={`/events?cursor=${nextCursor}`}>Next page</TextLink>}
    </div>
  );
}
