import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { EventTabs } from '../../../../../components/event-tabs';
import { TicketBoard } from '../../../../../components/tickets/ticket-board';
import {
  getActiveMembership,
  getCategories,
  getEvent,
  getOptionGroups,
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

  const canEdit = EVENT_EDITOR_ROLES.includes(organization.role);
  const [categories, pools, optionGroups, ticketTypes] = await Promise.all([
    getCategories(organization.id, eventId),
    getPools(organization.id, eventId),
    getOptionGroups(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="lg:hidden">
        <EventTabs canEdit={canEdit} eventId={event.id} />
      </div>
      <TicketBoard
        organizationId={organization.id}
        event={event}
        categories={categories}
        pools={pools}
        optionGroups={optionGroups}
        ticketTypes={toBoardTickets(ticketTypes, event)}
        canEdit={canEdit}
      />
    </div>
  );
}
