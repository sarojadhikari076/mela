import { Persons } from '@gravity-ui/icons';
import { listAttendeesQuerySchema, roleCan } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import {
  AttendeesDownload,
  AttendeesTable,
} from '../../../../../../components/orders/attendees-table';
import { readListParams } from '../../../../../../lib/list-params';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getAttendees } from '../../../../../../lib/server/session';
import { ListScope } from '../../../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../../../shared/data/list-toolbar';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { PageHeader } from '../../../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../../../shared/templates/list-template';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('attendee');

  return { title: `${t('label')} · Mela` };
}

export default async function EventAttendeesPage({ params, searchParams }: EventListRouteProps) {
  const t = await getTranslations('attendee');
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/attendees');
  const eventId = event.id;

  const query = readListParams(listAttendeesQuerySchema, await searchParams);
  const attendees = await getAttendees(organization.id, eventId, query);

  if (!attendees) {
    return (
      <ForbiddenSection
        level={2}
        description={t('description')}
        emptyTitle={t('forbidden')}
        title={t('label')}
      />
    );
  }

  const isFiltered = Boolean(query.q);

  if (attendees.total === 0 && !isFiltered) {
    return (
      <ListTemplate>
        <PageHeader level={2} title={t('label')} />
        <EmptyState icon={Persons} size="lg" title={t('noneTitle')}>
          {t('noneHint')}
        </EmptyState>
      </ListTemplate>
    );
  }

  return (
    <ListTemplate>
      <PageHeader level={2} title={t('label')} />
      <ListScope>
        <ListToolbar searchLabel={t('search')}>
          <AttendeesDownload eventId={event.id} organizationId={organization.id} />
        </ListToolbar>
        <AttendeesTable
          canReadHealth={roleCan(organization.role, 'read', 'SensitiveAnswer')}
          canRefund={roleCan(organization.role, 'refund', 'Order')}
          isFiltered={isFiltered}
          organizationId={organization.id}
          page={attendees}
        />
      </ListScope>
    </ListTemplate>
  );
}
