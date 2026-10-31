import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { TicketsManager } from '../../../../../components/tickets/tickets-manager';
import {
  getActiveMembership,
  getEvent,
  getPools,
  getTicketTypes,
} from '../../../../../lib/session';

export const metadata: Metadata = { title: 'Tickets · TicketPulse' };

export default async function EventTicketsPage({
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

  const [pools, ticketTypes] = await Promise.all([
    getPools(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);

  return (
    <TicketsManager
      organizationId={organization.id}
      event={event}
      pools={pools}
      ticketTypes={ticketTypes}
      canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
    />
  );
}
