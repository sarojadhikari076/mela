import { listIssuesQuerySchema } from '@ticketpulse/contracts';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { IssuesManager } from '../../../../../../components/issues/issues-manager';
import { ForbiddenSection } from '../../../../../../components/shell/empty-section';
import { withWhen } from '../../../../../../lib/issue-rows';
import { readListParams } from '../../../../../../lib/list-params';
import {
  getActiveMembership,
  getEvent,
  getIssueCounts,
  getIssues,
} from '../../../../../../lib/session';

export const metadata: Metadata = { title: 'Issues · TicketPulse' };

export default async function EventIssuesPage({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { eventId } = await params;
  const organization = await getActiveMembership();
  const event = organization && (await getEvent(organization.id, eventId));

  if (!organization || !event) {
    notFound();
  }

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
