import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { DoorAppLink } from '../../../../../../components/door/door-app-link';
import { DoorManager } from '../../../../../../components/door/door-manager';
import { requireEvent, type EventRouteProps } from '../../../../../../lib/server/event-route';
import {
  getCheckinStats,
  getEventStaff,
  getGates,
  getTicketTypes,
} from '../../../../../../lib/server/session';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { PageHeader } from '../../../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('door');

  return { title: `${t('title')} · Mela` };
}

export default async function EventDoorPage({ params }: EventRouteProps) {
  const t = await getTranslations('door');
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/door');
  const eventId = event.id;

  const canManage = roleCan(organization.role, 'write', 'Door');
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
        level={2}
        description={t('description')}
        emptyTitle={t('forbidden')}
        title={t('title')}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        actions={<DoorAppLink href={process.env.DOOR_URL ?? ''}>{t('openScanner')}</DoorAppLink>}
        level={2}
        title={t('title')}
      />
      <DoorManager
        canAssignManagers={canAssignManagers}
        canManage={canManage}
        eventId={event.id}
        gates={gates}
        organizationId={organization.id}
        staff={staff}
        stats={stats}
        tickets={tickets
          .filter(({ status, itemType }) => status !== 'ARCHIVED' && itemType === 'ADMISSION')
          .map(({ id, name }) => ({ value: id, label: name }))}
      />
    </div>
  );
}
