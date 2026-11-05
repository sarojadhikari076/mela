import { Alert, Chip, Paragraph } from '@heroui/react';
import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { ReactNode } from 'react';

import { EventHeaderActions } from '../../../../../components/events/event-header-actions';
import { EventTabs } from '../../../../../components/events/event-tabs';
import { eventStatusChip } from '../../../../../lib/labels/event-status';
import { requireEvent, type EventRouteProps } from '../../../../../lib/server/event-route';
import { getEventReadiness } from '../../../../../lib/server/session';
import { EventArtwork } from '../../../../../shared/event-artwork';
import { PageHeader } from '../../../../../shared/shell/page-header';

/** Whether TicketPulse lists it on its own pages. Its link works either way. */
const LISTING = {
  PENDING: { label: 'In review for listing', color: 'warning' },
  APPROVED: { label: 'Listed on TicketPulse', color: 'success' },
  REJECTED: { label: 'Not listed on TicketPulse', color: 'default' },
} as const;

export type EventLayoutProps = EventRouteProps & { children: ReactNode };

export default async function EventLayout({ params, children }: EventLayoutProps) {
  const { eventSlug } = await params;
  // Each page moves an old link by id on to the address, keeping its own part of the path.
  const { organization, event } = await requireEvent(eventSlug);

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
              {event.status === 'PUBLISHED' && !event.takedown && (
                <Chip color={LISTING[event.discovery].color} size="sm" variant="soft">
                  {LISTING[event.discovery].label}
                </Chip>
              )}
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
      {event.takedown && (
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>TicketPulse has taken this event down</Alert.Title>
            <Alert.Description>
              “{event.takedown.reason}” Its page is gone and nobody can buy. Tickets already sold
              still scan at the door. Reply to TicketPulse support to put it right.
            </Alert.Description>
          </Alert.Content>
        </Alert>
      )}
      <div className="lg:hidden">
        <EventTabs canEdit={canEdit} eventId={event.id} />
      </div>
      {children}
    </div>
  );
}
