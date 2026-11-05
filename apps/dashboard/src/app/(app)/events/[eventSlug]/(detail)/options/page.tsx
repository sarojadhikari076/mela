import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { OptionGroupsManager } from '../../../../../../components/tickets/option-groups-manager';
import { getOptionGroups, getTicketTypes } from '../../../../../../lib/server/session';
import { requireEvent } from '../../../../../../lib/server/event-route';

export const metadata: Metadata = { title: 'Options · TicketPulse' };

export default async function EventOptionsPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/options');
  const eventId = event.id;

  const [groups, ticketTypes] = await Promise.all([
    getOptionGroups(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);

  return (
    <OptionGroupsManager
      organizationId={organization.id}
      eventId={event.id}
      groups={groups}
      ticketNames={Object.fromEntries(ticketTypes.map(({ id, name }) => [id, name]))}
      canEdit={EVENT_EDITOR_ROLES.includes(organization.role)}
    />
  );
}
