import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';

import { OptionGroupsManager } from '../../../../../../components/tickets/option-groups-manager';
import { requireEvent, type EventRouteProps } from '../../../../../../lib/server/event-route';
import { getOptionGroups, getTicketTypes } from '../../../../../../lib/server/session';

export const metadata: Metadata = { title: 'Options · Mela' };

export default async function EventOptionsPage({ params }: EventRouteProps) {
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
      currency={event.currency}
      groups={groups}
      ticketNames={Object.fromEntries(ticketTypes.map(({ id, name }) => [id, name]))}
      canEdit={roleCan(organization.role, 'write', 'Event')}
    />
  );
}
