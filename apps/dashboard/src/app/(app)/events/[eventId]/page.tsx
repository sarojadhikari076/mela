import { Chip } from '@heroui/react';
import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { EventForm } from '../../../../components/event-form';
import { PageBreadcrumbs } from '../../../../components/shell/page-breadcrumbs';
import { PageHeader } from '../../../../components/shell/page-header';
import { EVENT_STATUS_LABELS } from '../../../../lib/event-status';
import { getActiveMembership, getEvent } from '../../../../lib/session';

export const metadata: Metadata = { title: 'Event · TicketPulse' };

export default async function EventPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  const canEdit = EVENT_EDITOR_ROLES.includes(organization.role);

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumbs items={[{ label: 'Events', href: '/events' }, { label: event.name }]} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title={event.name}
          description={canEdit ? 'Edit the details of this event.' : "This event's details."}
        />
        <Chip>{EVENT_STATUS_LABELS[event.status]}</Chip>
      </div>
      <EventForm key={event.id} organizationId={organization.id} event={event} canEdit={canEdit} />
    </div>
  );
}
