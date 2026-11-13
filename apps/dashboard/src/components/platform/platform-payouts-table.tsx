'use client';

import { Wallet } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { Page, PlatformPayout } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import type { Route } from 'next';
import NextLink from 'next/link';

import { PAYOUT_STATUS_LABELS } from '../../lib/labels/platform-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { PayoutActions } from './payout-actions';
import { Empty, LINK, type Dated } from './platform-table-parts';

export type PlatformPayoutRow = Dated<PlatformPayout>;

/** What happened last, in the words of the step that did it. */
function lastStep({ status, bankReference, failureReason }: PlatformPayoutRow): string {
  if (status === 'PAID') {
    return `Paid · ${bankReference ?? ''}`;
  }

  return failureReason ?? PAYOUT_STATUS_LABELS[status];
}

const columns = (isAdmin: boolean): DataColumn<PlatformPayoutRow>[] => [
  {
    id: 'organiser',
    header: 'Organiser',
    isRowHeader: true,
    cell: ({ organization, when, requestedByName }) => (
      <span className="cell-stack">
        <NextLink className={LINK} href={`/platform/organizations/${organization.id}` as Route}>
          {organization.name}
        </NextLink>
        <span className="text-xs text-muted">
          {when} · {requestedByName}
        </span>
      </span>
    ),
  },
  {
    id: 'account',
    header: 'To',
    cell: ({ accountName, bankName, bankBranch, accountNumberLast4 }) => (
      <span className="cell-stack">
        <span>{accountName}</span>
        <span className="text-xs text-muted">
          {bankName}, {bankBranch} · ···{accountNumberLast4}
        </span>
      </span>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    card: 'state',
    cell: (row) =>
      row.status === 'REQUESTED' || row.status === 'APPROVED' ? (
        <Chip color={row.status === 'REQUESTED' ? 'warning' : 'accent'} size="sm" variant="soft">
          {PAYOUT_STATUS_LABELS[row.status]}
        </Chip>
      ) : (
        <span className="text-xs whitespace-normal text-muted">{lastStep(row)}</span>
      ),
  },
  {
    id: 'amount',
    header: 'Amount',
    align: 'end',
    card: 'amount',
    cell: ({ amount }) => <span className="tabular-nums">{formatMoney(amount)}</span>,
  },
  ...(isAdmin
    ? [
        {
          id: 'actions',
          header: 'Actions',
          isHeaderHidden: true,
          align: 'end' as const,
          cell: (row: PlatformPayoutRow) => <PayoutActions payout={row} />,
        },
      ]
    : []),
];

export type PlatformPayoutsTableProps = { page: Page<PlatformPayoutRow>; isAdmin: boolean };

export function PlatformPayoutsTable({ page, isAdmin }: PlatformPayoutsTableProps) {
  return (
    <DataGrid
      columns={columns(isAdmin)}
      empty={<Empty icon={Wallet} title="No payouts here" />}
      getRowId={({ id }) => id}
      label="Payouts"
      page={page}
    />
  );
}
