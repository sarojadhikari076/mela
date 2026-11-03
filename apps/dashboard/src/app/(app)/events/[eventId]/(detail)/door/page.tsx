import { DOOR_MANAGER_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DoorManager } from '../../../../../../components/door/door-manager';
import { ForbiddenSection } from '../../../../../../components/shell/empty-section';
import {
  getActiveMembership,
  getCheckinStats,
  getEvent,
  getEventStaff,
  getGates,
  getTicketTypes,
} from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Door · TicketPulse' };

export default async function EventDoorPage({ params }: { params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

  const canManage = DOOR_MANAGER_ROLES.some((role) => role === organization.role);
  const [gates, staff, stats, tickets] = await Promise.all([
    getGates(organization.id, eventId),
    canManage ? getEventStaff(organization.id, eventId) : null,
    getCheckinStats(organization.id, eventId),
    getTicketTypes(organization.id, eventId),
  ]);

  if (!gates || !stats) {
    return (
      <ForbiddenSection
        description="Gates, door staff and who has arrived."
        emptyTitle="Your role can't see the door"
        title="Door"
      />
    );
  }

  return (
    <DoorManager
      canManage={canManage}
      doorUrl={process.env.DOOR_URL ?? ''}
      eventId={event.id}
      gates={gates}
      organizationId={organization.id}
      staff={staff}
      stats={stats}
      tickets={tickets
        .filter(({ status, itemType }) => status !== 'ARCHIVED' && itemType === 'ADMISSION')
        .map(({ id, name }) => ({ value: id, label: name }))}
    />
  );
}
