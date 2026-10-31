import { EVENT_EDITOR_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { OptionGroupsManager } from '../../../../../../components/tickets/option-groups-manager';
import {
  getActiveMembership,
  getEvent,
  getOptionGroups,
  getTicketTypes,
} from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Options · TicketPulse' };

export default async function EventOptionsPage({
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
