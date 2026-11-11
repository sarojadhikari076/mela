import { listIssuesQuerySchema } from '@mela/contracts';
import type { Metadata } from 'next';

import { IssuesManager } from '../../../components/issues/issues-manager';
import { withWhen } from '../../../lib/issue-rows';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { getEventOptions } from '../../../lib/server/event-directory';
import { getActiveMembership, getIssueCounts, getIssues } from '../../../lib/server/session';
import { ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Issues · Mela' };

const TITLE = 'Issues';
const DESCRIPTION = 'Lost property and problems that attendees report, across your events.';

export type IssuesPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function IssuesPage({ searchParams }: IssuesPageProps) {
  const organization = await getActiveMembership();
  const params = await searchParams;
  const query = readListParams(listIssuesQuerySchema, params);
  const [issues, counts, options] = organization
    ? await Promise.all([
        getIssues(organization.id, query),
        getIssueCounts(organization.id),
        getEventOptions(organization.id),
      ])
    : [null, null, []];

  if (!organization || !issues || !counts) {
    return (
      <ForbiddenSection
        description={DESCRIPTION}
        emptyTitle="Your role can't see reports"
        title={TITLE}
      />
    );
  }

  return (
    <IssuesManager
      showEvent
      header={<PageHeader title={TITLE} description={DESCRIPTION} />}
      counts={counts}
      eventFilter={{
        param: 'eventId',
        label: 'Filter by event',
        allLabel: 'All events',
        options,
      }}
      eventId={null}
      isFiltered={Boolean(query.q ?? query.kind ?? query.eventId ?? params.status)}
      organizationId={organization.id}
      page={withWhen(issues)}
    />
  );
}
