import { BANK_PAYOUT_STATUSES, listPlatformPayoutsQuerySchema } from '@mela/contracts';
import { formatDate } from '@mela/i18n';
import type { Metadata } from 'next';

import { BankFileButton } from '../../../../components/platform/bank-file-button';
import { PlatformPayoutsTable } from '../../../../components/platform/platform-payouts-table';
import { PAYOUT_STATUS_LABELS } from '../../../../lib/labels/platform-labels';
import { readListParams, type ListQuery } from '../../../../lib/list-params';
import { listPlatformPayouts } from '../../../../lib/server/platform-payouts';
import { getCurrentUser } from '../../../../lib/server/session';
import { ListScope } from '../../../../shared/data/list-scope';
import { ListToolbar } from '../../../../shared/data/list-toolbar';
import { PageHeader } from '../../../../shared/shell/page-header';
import { ListTemplate } from '../../../../shared/templates/list-template';

export const metadata: Metadata = { title: 'Payouts · Platform · Mela' };

export type PlatformPayoutsPageProps = {
  searchParams: Promise<ListQuery & { status?: string | string[] }>;
};

/**
 * Payouts to organisers' banks (decision 466): approve what owners asked for, send approved ones in
 * the bank's bulk transfer file, then say whether each was paid. Longest waiting first.
 */
export default async function PlatformPayoutsPage({ searchParams }: PlatformPayoutsPageProps) {
  const query = readListParams(listPlatformPayoutsQuerySchema, await searchParams);
  const [page, user] = await Promise.all([listPlatformPayouts(query), getCurrentUser()]);
  const isAdmin = user?.platformRole === 'ADMIN';
  const approved = query.status === 'APPROVED' ? page.items.map(({ id }) => id) : [];

  return (
    <ListTemplate>
      <PageHeader
        actions={
          isAdmin && query.status === 'APPROVED' ? (
            <BankFileButton
              fileName={`mela payouts ${formatDate(new Date().toISOString())}`}
              payoutIds={approved}
            />
          ) : undefined
        }
        description="Approve what owners ask for, make the bank file for approved ones, then mark each paid with the bank's reference, or not paid. Money comes off an organiser's balance when they ask, and goes back if a payout is cancelled or refused."
        title="Payouts"
      />
      <ListScope>
        <ListToolbar
          filters={[
            {
              param: 'status',
              label: 'Show',
              allLabel: PAYOUT_STATUS_LABELS.REQUESTED,
              options: BANK_PAYOUT_STATUSES.filter((status) => status !== 'REQUESTED').map(
                (status) => ({ value: status, label: PAYOUT_STATUS_LABELS[status] }),
              ),
            },
          ]}
        />
        <PlatformPayoutsTable isAdmin={isAdmin} page={page} />
      </ListScope>
    </ListTemplate>
  );
}
