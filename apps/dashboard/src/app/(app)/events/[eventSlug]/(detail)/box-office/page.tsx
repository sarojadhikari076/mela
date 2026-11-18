import { roleCan } from '@mela/contracts';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { BoxOfficeManager } from '../../../../../../components/box-office/box-office-manager';
import { DoorAppLink } from '../../../../../../components/door/door-app-link';
import { requireEvent, type EventRouteProps } from '../../../../../../lib/server/event-route';
import {
  getAllocations,
  getBoxOfficeTakings,
  getEventStaff,
  getTicketTypes,
} from '../../../../../../lib/server/session';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { PageHeader } from '../../../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('boxOffice');

  return { title: `${t('title')} · Mela` };
}

/** Selling at the door and through outlets (doc 07, "Box office"). */
export default async function EventBoxOfficePage({ params }: EventRouteProps) {
  const t = await getTranslations('boxOffice');
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/box-office');
  const canAllocate = roleCan(organization.role, 'write', 'Allocation');
  const [allocations, report, staff, tickets] = await Promise.all([
    getAllocations(organization.id, event.id),
    getBoxOfficeTakings(organization.id, event.id),
    canAllocate ? getEventStaff(organization.id, event.id) : null,
    getTicketTypes(organization.id, event.id),
  ]);

  if (!report) {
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
        actions={
          <DoorAppLink href={process.env.DOOR_URL ?? ''} variant="secondary">
            {t('openDoorApp')}
          </DoorAppLink>
        }
        description={t('lead')}
        level={2}
        title={t('title')}
      />
      <BoxOfficeManager
        allocations={canAllocate ? allocations : null}
        candidates={staff?.candidates ?? []}
        eventId={event.id}
        organizationId={organization.id}
        report={report}
        tickets={tickets
          .filter(({ status, saleMode }) => status === 'ACTIVE' && saleMode === 'STANDALONE')
          .map(({ id, name, stock }) => ({ value: id, label: name, available: stock.available }))}
      />
    </div>
  );
}
