import { listIssuesQuerySchema } from '@mela/contracts';
import type { Metadata } from 'next';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';

import { IssuesManager } from '../../../components/issues/issues-manager';
import { withWhen } from '../../../lib/issue-rows';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { getEventOptions } from '../../../lib/server/event-directory';
import { getActiveMembership, getIssueCounts, getIssues } from '../../../lib/server/session';
import { ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('issue');

  return { title: `${t('title')} · Mela` };
}

export type IssuesPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function IssuesPage({ searchParams }: IssuesPageProps) {
  const [t, language] = await Promise.all([getTranslations('issue'), getLocale()]);
  const timeZone = await getTimeZone();
  const title = t('title');
  const description = t('description');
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
    return <ForbiddenSection description={description} emptyTitle={t('forbidden')} title={title} />;
  }

  return (
    <IssuesManager
      showEvent
      header={<PageHeader title={title} description={description} />}
      counts={counts}
      eventFilter={{
        param: 'eventId',
        label: t('filterEvent'),
        allLabel: t('allEvents'),
        options,
      }}
      eventId={null}
      isFiltered={Boolean(query.q ?? query.kind ?? query.eventId ?? params.status)}
      organizationId={organization.id}
      page={withWhen(issues, { language, timeZone })}
    />
  );
}
