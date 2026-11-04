import { Persons } from '@gravity-ui/icons';
import { listAttendeesQuerySchema } from '@ticketpulse/contracts';
import { EmptyState } from '@ticketpulse/ui';
import type { Metadata } from 'next';

import { ListPage } from '../../../../../../components/data/list-page';
import { ListScope } from '../../../../../../components/data/list-scope';
import { ListToolbar } from '../../../../../../components/data/list-toolbar';
import {
  AttendeesDownload,
  AttendeesTable,
} from '../../../../../../components/orders/attendees-table';
import { ForbiddenSection } from '../../../../../../components/shell/empty-section';
import { readListParams } from '../../../../../../lib/list-params';
import { canReadHealthAnswers, canRefundOrders } from '../../../../../../lib/roles';
import { getAttendees } from '../../../../../../lib/session';
import { requireEvent } from '../../../../../../lib/event-route';

export const metadata: Metadata = { title: 'Attendees · TicketPulse' };

const TITLE = 'Attendees';
const DESCRIPTION = 'Everyone with a ticket to this event.';

export default async function EventAttendeesPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/attendees');
  const eventId = event.id;

  const query = readListParams(listAttendeesQuerySchema, await searchParams);
  const attendees = await getAttendees(organization.id, eventId, query);

  if (!attendees) {
    return (
      <ForbiddenSection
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
          canReadHealth={canReadHealthAnswers(organization.role)}
          canRefund={canRefundOrders(organization.role)}
          isFiltered={isFiltered}
          organizationId={organization.id}
          page={attendees}
        />
      </ListScope>
    </ListPage>
  );
}
