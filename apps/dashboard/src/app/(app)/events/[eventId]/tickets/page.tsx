import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { TicketBoard } from '../../../../../components/tickets/ticket-board';
import {
  getActiveMembership,
  getCategories,
  getEvent,
  getPools,
  getTicketTypes,
} from '../../../../../lib/session';
import { toBoardTickets } from '../../../../../lib/ticket-timing';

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

  const [categories, pools, ticketTypes] = await Promise.all([
    getCategories(organization.id, eventId),
    getPools(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);

  return (
    <TicketBoard
      organizationId={organization.id}
      event={event}
      categories={categories}
      pools={pools}
      ticketTypes={toBoardTickets(ticketTypes, event)}
      canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
    />
  );
}
