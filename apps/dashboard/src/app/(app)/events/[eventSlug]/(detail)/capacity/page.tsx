import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { PoolsManager } from '../../../../../../components/tickets/pools-manager';
import { getPools } from '../../../../../../lib/server/session';
import { requireEvent } from '../../../../../../lib/server/event-route';

export const metadata: Metadata = { title: 'Capacity · TicketPulse' };

export default async function EventCapacityPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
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
