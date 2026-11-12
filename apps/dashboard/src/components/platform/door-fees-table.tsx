'use client';

import { CreditCard } from '@gravity-ui/icons';
import type { DoorFeesOwed, Page } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import type { Route } from 'next';
import NextLink from 'next/link';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { DoorFeeActions } from './door-fee-actions';
import { Empty, LINK, type Dated } from './platform-table-parts';

export type DoorFeesRow = Dated<DoorFeesOwed>;

const columns = (isAdmin: boolean): DataColumn<DoorFeesRow>[] => [
  {
    id: 'organiser',
    header: 'Organiser',
    isRowHeader: true,
    cell: ({ organization, sales }) => (
      <span className="flex flex-col">
        <NextLink className={LINK} href={`/platform/organizations/${organization.id}` as Route}>
          {organization.name}
        </NextLink>
        <span className="text-xs text-muted">
          {sales} door {sales === 1 ? 'sale' : 'sales'}
        </span>
      </span>
    ),
  },
  {
    id: 'since',
    header: 'Owed since',
    card: 'state',
    cell: ({ when }) => <span className="text-muted">{when}</span>,
  },
  {
    id: 'amount',
    header: 'Owed',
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
          cell: (row: DoorFeesRow) => <DoorFeeActions owed={row} />,
        },
      ]
    : []),
];

export type DoorFeesTableProps = { page: Page<DoorFeesRow>; isAdmin: boolean };

export function DoorFeesTable({ page, isAdmin }: DoorFeesTableProps) {
  return (
    <DataGrid
      columns={columns(isAdmin)}
      empty={<Empty icon={CreditCard} title="No door fees owed" />}
      getRowId={({ organization, currency }) => `${organization.id}:${currency}`}
      label="Door fees owed"
      page={page}
    />
  );
}
