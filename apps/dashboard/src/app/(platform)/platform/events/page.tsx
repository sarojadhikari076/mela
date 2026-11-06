import { EVENT_STATUSES, listPlatformEventsQuerySchema } from '@ticketpulse/contracts';
import { formatLongDate } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { EventsTable } from '../../../../components/platform/platform-tables';
import { DISCOVERY_LABELS } from '../../../../lib/labels/platform-labels';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getPlatformEvents } from '../../../../lib/server/platform';
import { getCurrentUser } from '../../../../lib/server/session';
import { ListPage } from '../../../../shared/data/list-page';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Events · Platform · TicketPulse' };

const STATUS_LABELS = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  CANCELLED: 'Cancelled',
  ARCHIVED: 'Archived',
};

export type PlatformEventsPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function PlatformEventsPage({ searchParams }: PlatformEventsPageProps) {
  const query = readListParams(listPlatformEventsQuerySchema, await searchParams);
  const [page, user] = await Promise.all([getPlatformEvents(query), getCurrentUser()]);

  return (
    <ListPage>
      <PageHeader
        description="Published events wait for review before TicketPulse lists them. Their own links work either way."
        title="Events"
      />
      <ListScope>
        <ListToolbar
          filters={[
            {
              param: 'discovery',
              label: 'Filter by listing',
              allLabel: 'Any listing',
              options: (['PENDING', 'APPROVED', 'REJECTED'] as const).map((value) => ({
                value,
                label: DISCOVERY_LABELS[value],
              })),
            },
            {
              param: 'status',
              label: 'Filter by status',
              allLabel: 'Any status',
              options: EVENT_STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] })),
            },
            {
              param: 'listed',
              label: 'Filter by request',
              allLabel: 'Asked or not',
              options: [
                { value: 'yes', label: 'Asked to be listed' },
                { value: 'no', label: 'Not asked' },
              ],
            },
            {
              param: 'takenDown',
              label: 'Taken down',
              allLabel: 'Taken down or not',
              options: [{ value: 'yes', label: 'Taken down' }],
            },
          ]}
          searchLabel="Search by name, address or place"
        />
        <EventsTable
          canAct={user?.platformRole === 'ADMIN'}
          page={{
            ...page,
            items: page.items.map((event) => ({
              ...event,
              when: formatLongDate(event.startsAt, { timeZone: 'Europe/London' }),
            })),
          }}
          webUrl={process.env.WEB_URL ?? ''}
        />
      </ListScope>
    </ListPage>
  );
}
