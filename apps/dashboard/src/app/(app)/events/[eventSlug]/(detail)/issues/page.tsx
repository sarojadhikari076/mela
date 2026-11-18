import { listIssuesQuerySchema } from '@mela/contracts';
import type { Metadata } from 'next';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';

import { IssuesManager } from '../../../../../../components/issues/issues-manager';
import { withWhen } from '../../../../../../lib/issue-rows';
import { readListParams } from '../../../../../../lib/list-params';
import { requireEvent, type EventListRouteProps } from '../../../../../../lib/server/event-route';
import { getIssueCounts, getIssues } from '../../../../../../lib/server/session';
import { ForbiddenSection } from '../../../../../../shared/shell/empty-section';
import { PageHeader } from '../../../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('issue');

  return { title: `${t('title')} · Mela` };
}

export default async function EventIssuesPage({ params, searchParams }: EventListRouteProps) {
  const [t, language] = await Promise.all([getTranslations('issue'), getLocale()]);
  const timeZone = await getTimeZone();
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
        level={2}
        description={t('eventDescription')}
        emptyTitle={t('forbidden')}
        title={t('title')}
      />
    );
  }

  return (
    <IssuesManager
      header={<PageHeader level={2} title={t('title')} />}
      counts={counts}
      eventId={event.id}
      isFiltered={Boolean(query.q ?? query.kind ?? search.status)}
      organizationId={organization.id}
      page={withWhen(issues, { language, timeZone })}
      showEvent={false}
    />
  );
}
