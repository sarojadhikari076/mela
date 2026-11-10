import { Persons } from '@gravity-ui/icons';
import { listAttendeesQuerySchema, roleCan } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import type { Metadata } from 'next';

import {
  AttendeesDownload,
  AttendeesTable,
} from '../../../../../../components/orders/attendees-table';
import { readListParams } from '../../../../../../lib/list-params';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getAttendees } from '../../../../../../lib/server/session';
import { ListPage } from '../../../../../../shared/data/list-page';
import { ListScope } from '../../../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../../../shared/data/list-toolbar';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';

export const metadata: Metadata = { title: 'Attendees · Mela' };

const TITLE = 'Attendees';
const DESCRIPTION = 'Everyone with a ticket to this event.';

export default async function EventAttendeesPage({ params, searchParams }: EventListRouteProps) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/attendees');
  const eventId = event.id;

  const query = readListParams(listAttendeesQuerySchema, await searchParams);
  const attendees = await getAttendees(organization.id, eventId, query);

  if (!attendees) {
    return (
      <ForbiddenSection
        headingLevel={2}
        description={DESCRIPTION}
        emptyTitle="Your role can't see attendees"
        title={TITLE}
      />
    );
  }

  const isFiltered = Boolean(query.q);

  if (attendees.total === 0 && !isFiltered) {
    return (
      <EmptyState icon={Persons} size="lg" title="No attendees yet">
        Everyone with a ticket appears here.
      </EmptyState>
    );
  }

  return (
    <ListPage>
      <ListScope>
        <ListToolbar searchLabel="Search attendees">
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
    </ListPage>
  );
}
