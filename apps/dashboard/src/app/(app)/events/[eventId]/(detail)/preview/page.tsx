import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { EventPreviewWorkspace } from '../../../../../../components/events/event-preview-workspace';
import {
  getActiveMembership,
  getCategories,
  getEvent,
  getTicketTypes,
} from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Preview · TicketPulse' };

const EDITABLE_STATUSES = new Set(['DRAFT', 'PUBLISHED']);

export default async function EventPreviewPage({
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

  const [categories, tickets] = await Promise.all([
    getCategories(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);

  return (
    <EventPreviewWorkspace
      // A publish or an edit elsewhere changes the version, so the form starts again from it.
      key={event.version}
      canEdit={
        EVENT_EDITOR_ROLES.includes(organization.role) && EDITABLE_STATUSES.has(event.status)
      }
      categories={categories}
      event={event}
      organizationId={organization.id}
      organiser={organization.name}
      savedWhen={formatDateTime(event.startsAt, { timeZone: event.timezone })}
      tickets={tickets}
    />
  );
}
