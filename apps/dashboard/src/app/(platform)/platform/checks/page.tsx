import { listOrganizerChecksQuerySchema, ORGANIZER_CHECK_STATUSES } from '@mela/contracts';
import type { Metadata } from 'next';

import { OrganizerChecksTable } from '../../../../components/platform/organizer-checks-table';
import { CHECK_STATUS_LABELS } from '../../../../lib/labels/platform-labels';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { listPlatformOrganizerChecks } from '../../../../lib/server/platform-checks';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export const metadata: Metadata = { title: 'Organiser checks · Platform · Mela' };

export type PlatformChecksPageProps = { searchParams: Promise<ListQuery> };

/** Who Mela is about to pay, checked before any rupee leaves (decision 464). */
export default async function PlatformChecksPage({ searchParams }: PlatformChecksPageProps) {
  const query = readListParams(listOrganizerChecksQuerySchema, await searchParams);
  const page = await listPlatformOrganizerChecks(query);

  return (
    <ListTemplate>
      <PageHeader
        description="Identity and bank details organisers send before Mela pays them in rupees. Waiting first, oldest first."
        title="Organiser checks"
      />
      <ListScope>
        <ListToolbar
          filters={[
            {
              param: 'status',
              label: 'Status',
              allLabel: 'Everything sent',
              options: ORGANIZER_CHECK_STATUSES.filter((status) => status !== 'DRAFT').map(
                (value) => ({ value, label: CHECK_STATUS_LABELS[value] }),
              ),
            },
          ]}
        />
        <OrganizerChecksTable page={page} />
      </ListScope>
    </ListTemplate>
  );
}
