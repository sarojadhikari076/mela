import { Chip, Paragraph } from '@heroui/react';
import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { z } from 'zod';

import { EventTabs } from '../../../../../components/event-tabs';
import { EventArtwork } from '../../../../../components/events/event-artwork';
import { EventHeaderActions } from '../../../../../components/events/event-header-actions';
import { PageHeader } from '../../../../../components/shell/page-header';
import { eventStatusChip } from '../../../../../lib/event-status';
import { getActiveMembership, getEvent, getEventReadiness } from '../../../../../lib/session';

export default async function EventLayout({
  params,
  children,
}: {
  params: Promise<{ eventId: string }>;
  children: ReactNode;
}) {
  const { eventId } = await params;

  if (!z.uuid().safeParse(eventId).success) {
    redirect('/bad-request');
  }

  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  const readiness = await getEventReadiness(organization.id, event.id);
  const starts = formatDateTime(event.startsAt, { timeZone: event.timezone });
  const chip = eventStatusChip(event);
  const canEdit = EVENT_EDITOR_ROLES.includes(organization.role);

  return (
    <div className="flex min-h-full flex-col gap-6 has-data-page-fill:h-full">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <EventArtwork
            className="hidden h-16 w-24 shrink-0 rounded-xl sm:block"
            id={event.id}
            imageUrl={event.coverImageUrl}
            name={event.name}
          />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-3">
              <PageHeader title={event.name} />
              <Chip color={chip.color} size="sm" variant="soft">
                {chip.label}
              </Chip>
            </div>
            <Paragraph className="text-muted">
              {starts} · {event.venueName}, {event.city}
            </Paragraph>
          </div>
        </div>
        <EventHeaderActions
          canEdit={canEdit}
          event={event}
          organizationId={organization.id}
          readiness={readiness}
        />
      </div>
      <div className="lg:hidden">
        <EventTabs canEdit={canEdit} eventId={event.id} />
      </div>
      {children}
    </div>
  );
}
