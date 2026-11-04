import { listPlatformAuditQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { ListPage } from '../../../../components/data/list-page';
import { ListScope } from '../../../../components/data/list-scope';
import { ListToolbar } from '../../../../components/data/list-toolbar';
import { AuditTable } from '../../../../components/platform/platform-tables';
import { PageHeader } from '../../../../components/shell/page-header';
import { readListParams } from '../../../../lib/list-params';
import { getPlatformAuditLog } from '../../../../lib/platform';

export const metadata: Metadata = { title: 'Platform log · TicketPulse' };

export default async function PlatformAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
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
