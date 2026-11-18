import { listDoorFeesOwedQuerySchema } from '@mela/contracts';
import type { Metadata } from 'next';

import { DoorFeesTable } from '../../../../components/platform/door-fees-table';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { listDoorFeesOwed } from '../../../../lib/server/platform-door-fees';
import { getCurrentUser } from '../../../../lib/server/session';
import { ListScope } from '../../../../shared/data/list-scope';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export const metadata: Metadata = { title: 'Door fees · Platform · Mela' };

export type PlatformDoorFeesPageProps = { searchParams: Promise<ListQuery> };

/** Mela's fees on door sales that no payout has netted (decision 470), longest owed first. */
export default async function PlatformDoorFeesPage({ searchParams }: PlatformDoorFeesPageProps) {
  const query = readListParams(listDoorFeesOwedQuerySchema, await searchParams);
  const [page, user] = await Promise.all([listDoorFeesOwed(query), getCurrentUser()]);

  return (
    <ListTemplate>
      <PageHeader
        description="Mela's fee on each door sale is owed until a paid payout nets it or the organiser pays Mela directly. A rupee organiser's next paid payout settles its own; record a payment only when money has reached Mela's account."
        title="Door fees owed"
      />
      <ListScope>
        <DoorFeesTable isAdmin={user?.platformRole === 'ADMIN'} page={page} />
      </ListScope>
    </ListTemplate>
  );
}
