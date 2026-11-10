import { listIssuesQuerySchema } from '@mela/contracts';
import type { Metadata } from 'next';

import { IssuesManager } from '../../../../../../components/issues/issues-manager';
import { withWhen } from '../../../../../../lib/issue-rows';
import { readListParams } from '../../../../../../lib/list-params';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getIssueCounts, getIssues } from '../../../../../../lib/server/session';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';

export const metadata: Metadata = { title: 'Issues · Mela' };

export default async function EventIssuesPage({ params, searchParams }: EventListRouteProps) {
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
        headingLevel={2}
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
