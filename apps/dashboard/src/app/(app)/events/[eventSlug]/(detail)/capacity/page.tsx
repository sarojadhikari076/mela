import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { PoolsManager } from '../../../../../../components/tickets/pools-manager';
import { requireEvent, type EventRouteProps } from '../../../../../../lib/server/event-route';
import { getPools } from '../../../../../../lib/server/session';

export const metadata: Metadata = { title: 'Capacity · TicketPulse' };

export default async function EventCapacityPage({ params }: EventRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/capacity');
  const eventId = event.id;

  return (
    <PoolsManager
      organizationId={organization.id}
      eventId={event.id}
      pools={await getPools(organization.id, eventId)}
      canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
    />
  );
}
