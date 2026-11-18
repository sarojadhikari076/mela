import { listPlatformUsersQuerySchema } from '@mela/contracts';
import { HOME_TIME_ZONE, formatDateTime } from '@mela/i18n';
import type { Metadata } from 'next';

import { UsersTable } from '../../../../components/platform/platform-users-table';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { getPlatformUsers } from '../../../../lib/server/platform';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export const metadata: Metadata = { title: 'People · Platform · Mela' };

export type PlatformUsersPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function PlatformUsersPage({ searchParams }: PlatformUsersPageProps) {
  const query = readListParams(listPlatformUsersQuerySchema, await searchParams);
  const page = await getPlatformUsers(query);

  return (
    <ListTemplate>
      <PageHeader
        description="Everyone with a Mela account: organisers, their teams and our own staff."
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
                { value: 'staff', label: 'Mela staff' },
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
                ? formatDateTime(user.lastSignInAt, { timeZone: HOME_TIME_ZONE })
                : 'Never',
            })),
          }}
        />
      </ListScope>
    </ListTemplate>
  );
}
