'use client';

import { Persons } from '@gravity-ui/icons';
import type { AudienceMember, Page } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Breakable, EmptyState } from '@mela/ui';

import { formatAmounts } from '../../lib/amounts';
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
        <Breakable className="block text-xs text-muted" value={email} />
      </>
    ),
  },
  {
    id: 'orders',
    card: 'meta',
    header: 'Orders',
    align: 'end',
    allowsSorting: true,
    cell: ({ orders }) => <span className="tabular-nums">{formatCount(orders)}</span>,
  },
  {
    id: 'items',
    card: 'off',
    header: 'Items',
    align: 'end',
    from: 'wide',
    cell: ({ items }) => <span className="tabular-nums">{formatCount(items)}</span>,
  },
  {
    id: 'spent',
    card: 'amount',
    header: 'Spent',
    align: 'end',
    allowsSorting: true,
    cell: ({ spent }) => <span className="tabular-nums">{formatAmounts(spent)}</span>,
  },
  {
    id: 'lastOrderAt',
    card: 'meta',
    header: 'Last order',
    from: 'roomy',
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
