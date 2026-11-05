import { AUDIT_CATEGORIES, listAuditQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { AuditLogTable } from '../../../components/audit/audit-log-table';
import { AUDIT_CATEGORY_LABELS } from '../../../lib/labels/audit-labels';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { getActiveMembership, getAuditLog } from '../../../lib/server/session';
import { ListPage } from '../../../shared/data/list-page';
import { ListScope } from '../../../shared/data/list-scope';
import { ListToolbar } from '../../../shared/data/list-toolbar';
import { ForbiddenSection } from '../../../shared/shell/empty-section';
import { PageHeader } from '../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Audit log · TicketPulse' };

const TITLE = 'Audit log';
const DESCRIPTION = 'A permanent record of sensitive changes. Entries can’t be edited or removed.';

const CATEGORY_FILTER = {
  param: 'category',
  label: 'Filter by category',
  allLabel: 'Everything',
  options: AUDIT_CATEGORIES.map((value) => ({ value, label: AUDIT_CATEGORY_LABELS[value] })),
};

export type AuditLogPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function AuditLogPage({ searchParams }: AuditLogPageProps) {
  const organization = await getActiveMembership();
  const query = readListParams(listAuditQuerySchema, await searchParams);
  const log = organization && (await getAuditLog(organization.id, query));

  if (!log) {
    return (
      <ForbiddenSection
        description={DESCRIPTION}
        emptyTitle="Only owners and admins can see the audit log"
        title={TITLE}
      />
    );
  }

  return (
    <ListPage>
      <PageHeader title={TITLE} description={DESCRIPTION} />
      <ListScope>
        <ListToolbar filters={[CATEGORY_FILTER]} searchLabel="Search people and changes" />
        <AuditLogTable
          isFiltered={Boolean(query.q ?? query.category)}
          page={{
            ...log,
            items: log.items.map((entry) => ({
              ...entry,
              when: formatDateTime(entry.at, { timeZone: 'Europe/London' }),
            })),
          }}
        />
      </ListScope>
    </ListPage>
  );
}
