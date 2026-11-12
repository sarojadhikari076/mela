'use client';

import { Receipt } from '@gravity-ui/icons';
import type { EntertainmentTaxReport } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

/** Dates and amounts written on the server, so a browser's own `Intl` data can't change them. */
export type EntertainmentTaxRow = EntertainmentTaxReport['lines'][number] & {
  firstShow: string;
  admissionsText: string;
  taxText: string;
};

type Words = ReturnType<typeof useTranslations<'entertainmentTax'>>;

const columns = (t: Words): DataColumn<EntertainmentTaxRow>[] => [
  {
    id: 'event',
    header: t('column.event'),
    isRowHeader: true,
    cell: ({ event, firstShow }) => (
      <span className="flex flex-col">
        <span>{event.name}</span>
        <span className="text-xs text-muted">{firstShow}</span>
      </span>
    ),
  },
  {
    id: 'tickets',
    header: t('column.tickets'),
    align: 'end',
    from: 'roomy',
    cell: ({ tickets }) => <span className="tabular-nums">{tickets}</span>,
  },
  {
    id: 'admissions',
    header: t('column.admissions'),
    align: 'end',
    cell: ({ admissionsText }) => (
      <span className="whitespace-nowrap tabular-nums">{admissionsText}</span>
    ),
  },
  {
    id: 'tax',
    header: t('column.tax'),
    align: 'end',
    card: 'amount',
    cell: ({ taxText }) => <span className="whitespace-nowrap tabular-nums">{taxText}</span>,
  },
];

export type EntertainmentTaxTableProps = { rows: EntertainmentTaxRow[] };

export function EntertainmentTaxTable({ rows }: EntertainmentTaxTableProps) {
  const t = useTranslations('entertainmentTax');

  return (
    <DataGrid
      columns={columns(t)}
      empty={
        <EmptyState isPlain icon={Receipt} size="sm" title={t('empty.title')}>
          {t('empty.hint')}
        </EmptyState>
      }
      getRowId={({ event }) => event.id}
      label={t('title')}
      page={{ items: rows, total: rows.length, page: 1, pageSize: Math.max(rows.length, 1) }}
    />
  );
}
