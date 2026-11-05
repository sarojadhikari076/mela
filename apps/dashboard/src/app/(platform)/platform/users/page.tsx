import { listPlatformUsersQuerySchema } from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Metadata } from 'next';

import { UsersTable } from '../../../../components/platform/platform-tables';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getPlatformUsers } from '../../../../lib/server/platform';
import { ListPage } from '../../../../shared/data/list-page';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'People · Platform · TicketPulse' };

export type PlatformUsersPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function PlatformUsersPage({ searchParams }: PlatformUsersPageProps) {
  const query = readListParams(listPlatformUsersQuerySchema, await searchParams);
  const page = await getPlatformUsers(query);

  return (
    <ListPage>
      <PageHeader
        description="Everyone with a TicketPulse account: organisers, their teams and our own staff."
        title="People"
      />
      <ListScope>
        <ListToolbar
          filters={[
            {
              param: 'filter',
              label: 'Show',
              allLabel: 'Everyone',
              options: [
                { value: 'staff', label: 'TicketPulse staff' },
                { value: 'disabled', label: 'Disabled' },
                { value: 'no-organization', label: 'In no organisation' },
              ],
            },
          ]}
          searchLabel="Search by name or email"
        />
        <UsersTable
          page={{
            ...page,
            items: page.items.map((user) => ({
              ...user,
              when: user.lastSignInAt
                ? formatDateTime(user.lastSignInAt, { timeZone: 'Europe/London' })
                : 'Never',
            })),
          }}
        />
      </ListScope>
    </ListPage>
  );
}
