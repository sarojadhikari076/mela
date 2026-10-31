import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { EventForm } from '../../../../components/event-form';
import { getActiveMembership, getEvent } from '../../../../lib/session';

export const metadata: Metadata = { title: 'Event · TicketPulse' };

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  return (
    <EventForm
      key={event.id}
      organizationId={organization.id}
      event={event}
      canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
    />
  );
}
