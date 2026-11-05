import { listPlatformAuditQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { AuditTable } from '../../../../components/platform/platform-tables';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getPlatformAuditLog } from '../../../../lib/server/platform';
import { ListPage } from '../../../../shared/data/list-page';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Platform log · TicketPulse' };

export type PlatformAuditPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function PlatformAuditPage({ searchParams }: PlatformAuditPageProps) {
  const query = readListParams(listPlatformAuditQuerySchema, await searchParams);
  const page = await getPlatformAuditLog(query);

  return (
    <ListPage>
      <PageHeader
        description="Everything TicketPulse staff have changed, with who, when and why. Nobody can edit or delete it."
        title="Platform log"
      />
      <ListScope>
        <ListToolbar
          filters={[
            {
              param: 'target',
              label: 'Filter by kind',
              allLabel: 'Everything',
              options: [
                { value: 'ORGANIZATION', label: 'Organisations' },
                { value: 'EVENT', label: 'Events' },
                { value: 'USER', label: 'People' },
                { value: 'SYSTEM', label: 'System' },
              ],
            },
          ]}
          searchLabel="Search by who, what or why"
        />
        <AuditTable
          page={{
            ...page,
            items: page.items.map((entry) => ({
              ...entry,
              when: formatDateTime(entry.createdAt, { timeZone: 'Europe/London' }),
            })),
          }}
        />
      </ListScope>
    </ListPage>
  );
}
