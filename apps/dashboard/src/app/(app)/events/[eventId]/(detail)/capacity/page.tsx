import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PoolsManager } from '../../../../../../components/tickets/pools-manager';
import { getActiveMembership, getEvent, getPools } from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Capacity · TicketPulse' };

export default async function EventCapacityPage({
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

  return (
    <PoolsManager
      organizationId={organization.id}
      eventId={event.id}
      pools={await getPools(organization.id, eventId)}
      canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
    />
  );
}
