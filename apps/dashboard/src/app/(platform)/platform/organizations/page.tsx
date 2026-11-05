import { listPlatformOrganizationsQuerySchema } from '@ticketpulse/contracts';
import { formatDate } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { OrganizationsTable } from '../../../../components/platform/platform-tables';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getPlatformOrganizations } from '../../../../lib/server/platform';
import { ListPage } from '../../../../shared/data/list-page';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Organisations · Platform · TicketPulse' };

export type PlatformOrganizationsPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function PlatformOrganizationsPage({
  searchParams,
}: PlatformOrganizationsPageProps) {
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
