import { listIssuesQuerySchema } from '@ticketpulse/contracts';
import type { Metadata } from 'next';

import { IssuesManager } from '../../../../../../components/issues/issues-manager';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { withWhen } from '../../../../../../lib/issue-rows';
import { readListParams } from '../../../../../../lib/list-params';
import { getIssueCounts, getIssues } from '../../../../../../lib/server/session';
import { requireEvent } from '../../../../../../lib/server/event-route';

export const metadata: Metadata = { title: 'Issues · TicketPulse' };

export default async function EventIssuesPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { eventSlug } = await params;
  const { organization, event } = await requireEvent(eventSlug, '/issues');
  const eventId = event.id;

  const search = await searchParams;
  const query = { ...readListParams(listIssuesQuerySchema, search), eventId };
  const [issues, counts] = await Promise.all([
    getIssues(organization.id, query),
    getIssueCounts(organization.id, eventId),
  ]);

  if (!issues || !counts) {
    return (
      <ForbiddenSection
        description="Lost property and problems attendees report at this event."
        emptyTitle="Your role can't see reports"
        title="Issues"
      />
    );
  }

  return (
    <IssuesManager
      counts={counts}
      eventId={event.id}
      isFiltered={Boolean(query.q ?? query.kind ?? search.status)}
      organizationId={organization.id}
      page={withWhen(issues)}
      showEvent={false}
    />
  );
}
