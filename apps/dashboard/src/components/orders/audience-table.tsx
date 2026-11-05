'use client';

import { Persons } from '@gravity-ui/icons';
import type { AudienceMember, Page } from '@ticketpulse/contracts';
import { formatCount, formatMoney } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

/** Formatted on the server, because browsers name timezones differently. */
export type AudienceRow = AudienceMember & { when: string };

const COLUMNS: DataColumn<AudienceRow>[] = [
  {
    id: 'name',
    header: 'Buyer',
    isRowHeader: true,
    allowsSorting: true,
    cell: ({ name, email }) => (
      <>
        <span className="font-medium">{name}</span>
        <span className="block text-xs break-all text-muted">{email}</span>
      </>
    ),
  },
  {
    id: 'orders',
    header: 'Orders',
    align: 'end',
    allowsSorting: true,
    cell: ({ orders }) => <span className="tabular-nums">{formatCount(orders)}</span>,
  },
  {
    id: 'items',
    header: 'Items',
    align: 'end',
    from: 'md',
    cell: ({ items }) => <span className="tabular-nums">{formatCount(items)}</span>,
  },
  {
    id: 'spent',
    header: 'Spent',
    align: 'end',
    allowsSorting: true,
    cell: ({ spent }) => <span className="tabular-nums">{formatMoney(spent)}</span>,
  },
  {
    id: 'lastOrderAt',
    header: 'Last order',
    from: 'sm',
    allowsSorting: true,
    cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
  },
];

export type AudienceTableProps = { page: Page<AudienceRow> };

export function AudienceTable({ page }: AudienceTableProps) {
  return (
    <DataGrid
      columns={COLUMNS}
      defaultSort={{ column: 'lastOrderAt', direction: 'desc' }}
      empty={
        <EmptyState isPlain icon={Persons} size="sm" title="Nobody matches that search">
          Try part of a name or an email address.
        </EmptyState>
      }
      getRowId={({ email }) => email}
      label="Audience"
      page={page}
    />
  );
}
