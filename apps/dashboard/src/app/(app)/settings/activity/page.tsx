import { AUDIT_CATEGORIES, listAuditQuerySchema } from '@mela/contracts';
import { formatDateTimeIn } from '@mela/i18n';
import type { Metadata } from 'next';
import { getLocale, getTimeZone, getTranslations } from 'next-intl/server';

import { AuditLogTable } from '../../../../components/audit/audit-log-table';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getActiveMembership, getAuditLog } from '../../../../lib/server/session';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { ForbiddenSection } from '../../../../shared/shell/empty-section';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.pages');

  return { title: `${t('activity')} · Mela` };
}

export type AuditLogPageProps = {
  searchParams: Promise<ListQuery>;
};

/** The audit log, under Settings as Activity since decision 841. */
export default async function ActivityPage({ searchParams }: AuditLogPageProps) {
  const [t, pages, language] = await Promise.all([
    getTranslations('audit'),
    getTranslations('settings.pages'),
    getLocale(),
  ]);
  const timeZone = await getTimeZone();
  const title = pages('activity');
  const description = t('description');
  const categoryFilter = {
    param: 'category',
    label: t('filterCategory'),
    allLabel: t('everything'),
    options: AUDIT_CATEGORIES.map((value) => ({ value, label: t(`category.${value}`) })),
  };
  const organization = await getActiveMembership();
  const query = readListParams(listAuditQuerySchema, await searchParams);
  const log = organization && (await getAuditLog(organization.id, query));

  if (!log) {
    return <ForbiddenSection emptyTitle={t('forbidden')} level={2} title={title} />;
  }

  return (
    <ListTemplate>
      <PageHeader description={description} level={2} title={title} />
      <ListScope>
        <ListToolbar filters={[categoryFilter]} searchLabel={t('search')} />
        <AuditLogTable
          isFiltered={Boolean(query.q ?? query.category)}
          page={{
            ...log,
            items: log.items.map((entry) => ({
              ...entry,
              when: formatDateTimeIn(entry.at, { language, timeZone }),
            })),
          }}
        />
      </ListScope>
    </ListTemplate>
  );
}
