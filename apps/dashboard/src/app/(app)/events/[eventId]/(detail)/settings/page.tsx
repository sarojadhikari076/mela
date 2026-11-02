import { Alert } from '@heroui/react';
import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { EventForm } from '../../../../../../components/event-form';
import { EventImages } from '../../../../../../components/events/event-images';
import { getActiveMembership, getEvent } from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Event settings · TicketPulse' };

/** Everything about an event that isn't a ticket, split up so nothing is a long scroll. */
export default async function EventSettingsPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  if (!EVENT_EDITOR_ROLES.includes(organization.role)) {
    redirect(`/events/${event.id}`);
  }

  const isEditable = event.status === 'DRAFT' || event.status === 'PUBLISHED';

  return (
    <div className="flex flex-col gap-4">
      {!isEditable && (
        <Alert>
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>This event can&apos;t be changed</Alert.Title>
            <Alert.Description>
              It&apos;s cancelled or archived, so its details are kept as they were.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <EventForm
        canEdit={isEditable}
        event={event}
        {...(isEditable && {
          images: <EventImages event={event} organizationId={organization.id} />,
        })}
        layout="tabs"
        organizationId={organization.id}
      />
    </div>
  );
}
