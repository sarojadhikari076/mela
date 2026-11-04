import { listIssuesQuerySchema } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { IssuesManager } from '../../../components/issues/issues-manager';
import { ForbiddenSection } from '../../../components/shell/empty-section';
import { PageHeader } from '../../../components/shell/page-header';
import { withWhen } from '../../../lib/issue-rows';
import { readListParams } from '../../../lib/list-params';
import { getActiveMembership, getEvents, getIssueCounts, getIssues } from '../../../lib/session';

export const metadata: Metadata = { title: 'Issues · TicketPulse' };

const TITLE = 'Issues';
const DESCRIPTION = 'Lost property and problems that attendees report, across your events.';
const EVENT_FILTER_LIMIT = 100;

export default async function IssuesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const organization = await getActiveMembership();
  const params = await searchParams;
  const query = readListParams(listIssuesQuerySchema, params);
  const [issues, counts] = organization
    ? await Promise.all([getIssues(organization.id, query), getIssueCounts(organization.id)])
    : [null, null];

  if (!organization || !issues || !counts) {
    return (
      <ForbiddenSection
        description={DESCRIPTION}
        emptyTitle="Your role can't see reports"
        title={TITLE}
      />
    );
  }

  const { items: events } = await getEvents(organization.id, {
    page: 1,
    pageSize: EVENT_FILTER_LIMIT,
    sort: 'name',
    dir: 'asc',
  });

  return (
    <>
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <IssuesManager
        showEvent
        counts={counts}
        eventFilter={{
          param: 'eventId',
          label: 'Filter by event',
          allLabel: 'All events',
          options: events.map(({ id, name }) => ({ value: id, label: name })),
        }}
        eventId={null}
        isFiltered={Boolean(query.q ?? query.kind ?? query.eventId ?? params.status)}
        organizationId={organization.id}
        page={withWhen(issues)}
      />
    </>
  );
}
