'use client';

import { ArrowUturnCcwLeft } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { Page, RefundByHand } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import type { Route } from 'next';
import NextLink from 'next/link';

import { PAYMENT_PROVIDER_LABELS } from '../../lib/labels/platform-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { Empty, LINK, type Dated } from './platform-table-parts';
import { RefundByHandActions } from './refund-by-hand-actions';

/** `due` is written on the server, with whether it has passed. */
export type RefundByHandRow = Dated<RefundByHand> & { due: string; isOverdue: boolean };

const columns = (isAdmin: boolean): DataColumn<RefundByHandRow>[] => [
  {
    id: 'order',
    header: 'Order',
    isRowHeader: true,
    cell: ({ order, organization, event }) => (
      <span className="flex flex-col">
        <NextLink className={LINK} href={`/platform/orders?q=${order.code}` as Route}>
          {order.code}
        </NextLink>
        <span className="text-xs text-muted">
          {organization.name} · {event.name}
        </span>
      </span>
    ),
  },
  {
    id: 'buyer',
    header: 'Buyer',
    cell: ({ buyer }) => (
      <span className="flex flex-col">
        <span>{buyer.name}</span>
        <span className="text-xs text-muted">{buyer.phone || buyer.email}</span>
      </span>
    ),
  },
  {
    id: 'wallet',
    header: 'Wallet',
    cell: ({ provider, paymentReference }) => (
      <span className="flex flex-col">
        <span>{PAYMENT_PROVIDER_LABELS[provider]}</span>
        <span className="font-mono text-xs text-muted">{paymentReference}</span>
      </span>
    ),
  },
  {
    id: 'due',
    header: 'Due',
    card: 'state',
    cell: ({ due, isOverdue, status, handReference, failureReason }) =>
      status === 'PENDING' ? (
        <Chip color={isOverdue ? 'danger' : 'warning'} size="sm" variant="soft">
          {isOverdue ? `Overdue since ${due}` : `By ${due}`}
        </Chip>
      ) : (
        <span className="text-xs text-muted">
          {status === 'SUCCEEDED' ? `Sent · ${handReference ?? ''}` : (failureReason ?? 'Not sent')}
        </span>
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
          cell: (row: RefundByHandRow) =>
            row.status === 'PENDING' ? <RefundByHandActions refund={row} /> : null,
        },
      ]
    : []),
];

export type RefundsByHandTableProps = { page: Page<RefundByHandRow>; isAdmin: boolean };

export function RefundsByHandTable({ page, isAdmin }: RefundsByHandTableProps) {
  return (
    <DataGrid
      columns={columns(isAdmin)}
      empty={<Empty icon={ArrowUturnCcwLeft} title="Nothing to send" />}
      getRowId={({ id }) => id}
      label="Refunds to send"
      page={page}
    />
  );
}
