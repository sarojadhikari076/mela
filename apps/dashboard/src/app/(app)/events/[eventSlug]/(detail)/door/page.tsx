import { DOOR_MANAGER_ROLES } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { DoorManager } from '../../../../../../components/door/door-manager';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import {
  getCheckinStats,
  getEventStaff,
  getGates,
  getTicketTypes,
} from '../../../../../../lib/server/session';
import { requireEvent } from '../../../../../../lib/server/event-route';

export const metadata: Metadata = { title: 'Door · TicketPulse' };

export default async function EventDoorPage({
  params,
}: {
  params: Promise<{ eventSlug: string }>;
}) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/door');
  const eventId = event.id;

  const canManage = DOOR_MANAGER_ROLES.some((role) => role === organization.role);
  // Only they choose who manages an event, so a manager can't hand themselves more (doc 03).
  const canAssignManagers = organization.role === 'owner' || organization.role === 'admin';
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
      canAssignManagers={canAssignManagers}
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
