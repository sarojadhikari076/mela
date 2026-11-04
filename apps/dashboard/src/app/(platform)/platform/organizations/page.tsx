import { listPlatformOrganizationsQuerySchema } from '@ticketpulse/contracts';
import { formatDate } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { ListPage } from '../../../../components/data/list-page';
import { ListScope } from '../../../../components/data/list-scope';
import { ListToolbar } from '../../../../components/data/list-toolbar';
import { OrganizationsTable } from '../../../../components/platform/platform-tables';
import { PageHeader } from '../../../../components/shell/page-header';
import { readListParams } from '../../../../lib/list-params';
import { getPlatformOrganizations } from '../../../../lib/platform';

export const metadata: Metadata = { title: 'Organisations · Platform · TicketPulse' };

export default async function PlatformOrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = readListParams(listPlatformOrganizationsQuerySchema, await searchParams);
  const page = await getPlatformOrganizations(query);

  return (
    <ListPage>
      <PageHeader
        description="Every organiser on TicketPulse, with what they sell and how they're paid."
        title="Organisations"
      />
      <ListScope>
        <ListToolbar
          filters={[
            {
              param: 'status',
              label: 'Filter by status',
              allLabel: 'Any status',
              options: [
                { value: 'active', label: 'Active' },
                { value: 'suspended', label: 'Suspended' },
              ],
            },
          ]}
          searchLabel="Search by name or web address"
        />
        <OrganizationsTable
          page={{
            ...page,
            items: page.items.map((organization) => ({
              ...organization,
              when: formatDate(organization.createdAt),
            })),
          }}
        />
      </ListScope>
    </ListPage>
  );
}
