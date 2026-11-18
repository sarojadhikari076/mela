'use client';

import { Persons } from '@gravity-ui/icons';
import type { AudienceMember, Page } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { Breakable, EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { formatAmounts } from '../../lib/amounts';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

/** Formatted on the server, because browsers name timezones differently. */
export type AudienceRow = AudienceMember & { when: string };

type AudienceWords = ReturnType<typeof useTranslations<'audience'>>;

const columns = (t: AudienceWords): DataColumn<AudienceRow>[] => [
  {
    id: 'name',
    header: t('column.buyer'),
    isRowHeader: true,
    allowsSorting: true,
    cell: ({ name, email, phone }) => (
      <>
        <span className="font-medium">{name}</span>
        <Breakable className="block text-xs text-muted" value={email || phone} />
      </>
    ),
  },
  {
    id: 'orders',
    card: 'meta',
    header: t('column.orders'),
    align: 'end',
    allowsSorting: true,
    // A bare number on a phone's ledger line says nothing, so the line words it.
    cell: ({ orders }) => (
      <>
        <span className="hidden tabular-nums @medium/grid:inline">{formatCount(orders)}</span>
        <span className="@medium/grid:hidden">{t('ordersCount', { count: orders })}</span>
      </>
    ),
  },
  {
    id: 'items',
    card: 'off',
    header: t('column.items'),
    align: 'end',
    from: 'wide',
    cell: ({ items }) => <span className="tabular-nums">{formatCount(items)}</span>,
  },
  {
    id: 'spent',
    card: 'amount',
    header: t('column.spent'),
    align: 'end',
    allowsSorting: true,
    cell: ({ spent }) => <span className="tabular-nums">{formatAmounts(spent)}</span>,
  },
  {
    id: 'lastOrderAt',
    card: 'meta',
    header: t('column.lastOrder'),
    from: 'roomy',
    allowsSorting: true,
    cell: ({ when }) => (
      <span className="whitespace-nowrap text-muted">
        <span className="@medium/grid:hidden">{t('lastOn', { when })}</span>
        <span className="hidden @medium/grid:inline">{when}</span>
      </span>
    ),
  },
];

export type AudienceTableProps = { page: Page<AudienceRow> };

export function AudienceTable({ page }: AudienceTableProps) {
  const t = useTranslations('audience');

  return (
    <DataGrid
      columns={columns(t)}
      defaultSort={{ column: 'lastOrderAt', direction: 'desc' }}
      empty={
        <EmptyState isPlain icon={Persons} size="sm" title={t('empty.title')}>
          {t('empty.hint')}
        </EmptyState>
      }
      getRowId={({ email, phone }) => email || phone}
      label={t('label')}
      page={page}
    />
  );
}
