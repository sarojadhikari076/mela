'use client';

import { Wallet } from '@gravity-ui/icons';
import type { LedgerEntry, Page } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import type { Route } from 'next';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

/** Dates and amounts written on the server, so a browser's own `Intl` data can't change them. */
export type LedgerRow = LedgerEntry & {
  when: string;
  amountText: string;
  availableFromText: string | null;
};

type Words = ReturnType<typeof useTranslations<'payouts'>>;

const columns = (t: Words): DataColumn<LedgerRow>[] => [
  {
    id: 'what',
    header: t('column.what'),
    isRowHeader: true,
    cell: ({ kind, order, memo }) => (
      <span className="flex flex-col">
        <span className="whitespace-nowrap">{t(`kind.${kind}`)}</span>
        {order && (
          <Link
            className="text-xs text-muted underline-offset-2 hover:underline"
            href={`/orders?q=${encodeURIComponent(order.code)}` as Route}
          >
            {order.code}
          </Link>
        )}
        {memo && <span className="text-xs whitespace-normal text-muted">{memo}</span>}
      </span>
    ),
  },
  {
    id: 'event',
    header: t('column.event'),
    from: 'roomy',
    cell: ({ event }) => event?.name ?? '',
  },
  {
    id: 'date',
    header: t('column.date'),
    from: 'roomy',
    cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
  },
  {
    id: 'availableFrom',
    header: t('column.availableFrom'),
    from: 'roomy',
    card: 'state',
    cell: ({ availableFromText }) => (
      <span className="whitespace-nowrap text-muted">{availableFromText ?? t('now')}</span>
    ),
  },
  {
    id: 'amount',
    header: t('column.amount'),
    align: 'end',
    card: 'amount',
    cell: ({ amount, amountText }) => (
      <span
        className={`whitespace-nowrap tabular-nums ${amount.amountMinor < 0 ? 'text-danger' : 'text-success'}`}
      >
        {amount.amountMinor > 0 ? `+${amountText}` : amountText}
      </span>
    ),
  },
];

export type LedgerTableProps = { page: Page<LedgerRow> };

/** Every amount added to or taken off what Mela owes the organiser (decision 463). */
export function LedgerTable({ page }: LedgerTableProps) {
  const t = useTranslations('payouts');

  return (
    <DataGrid
      columns={columns(t)}
      empty={
        <EmptyState isPlain icon={Wallet} size="sm" title={t('empty.title')}>
          {t('empty.none')}
        </EmptyState>
      }
      getRowId={({ id }) => id}
      label={t('statement')}
      page={page}
    />
  );
}
