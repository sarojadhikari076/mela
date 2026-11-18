import { listPlatformComplaintsQuerySchema } from '@mela/contracts';
import { HOME_TIME_ZONE, formatDateTime } from '@mela/i18n';
import type { Metadata } from 'next';

import { ComplaintsTable } from '../../../../components/platform/complaints-table';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getPlatformComplaints } from '../../../../lib/server/platform';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export const metadata: Metadata = { title: 'Complaints · Platform · Mela' };

export type PlatformComplaintsPageProps = { searchParams: Promise<ListQuery> };

/** The complaints desk: buyers' complaints to Mela, each due 15 days after it came (501). */
export default async function PlatformComplaintsPage({
  searchParams,
}: PlatformComplaintsPageProps) {
  const query = readListParams(listPlatformComplaintsQuerySchema, await searchParams);
  const page = await getPlatformComplaints(query);

  return (
    <ListTemplate>
      <PageHeader
        description="Complaints buyers send from the storefront. Each is answered by email in their language, within 15 days."
        title="Complaints"
      />
      <ListScope>
        <ListToolbar
          filters={[
            {
              param: 'filter',
              label: 'Show',
              allLabel: 'Open',
              options: [
                { value: 'overdue', label: 'Overdue' },
                { value: 'mine', label: 'Mine' },
                { value: 'resolved', label: 'Resolved' },
              ],
            },
          ]}
        />
        <ComplaintsTable
          page={{
            ...page,
            items: page.items.map((complaint) => ({
              ...complaint,
              when: formatDateTime(complaint.dueAt, { timeZone: HOME_TIME_ZONE }),
            })),
          }}
        />
      </ListScope>
    </ListTemplate>
  );
}
