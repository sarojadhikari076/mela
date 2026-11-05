import { Alert } from '@heroui/react';
import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { EventForm } from '../../../../../../components/events/event-form';
import { EventImages } from '../../../../../../components/events/event-images';
import { requireEvent } from '../../../../../../lib/server/event-route';

export const metadata: Metadata = { title: 'Event settings · TicketPulse' };

/** Everything about an event that isn't a ticket, split up so nothing is a long scroll. */
export default async function EventSettingsPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/settings');

  if (!EVENT_EDITOR_ROLES.includes(organization.role)) {
    redirect(`/events/${event.slug}`);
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
