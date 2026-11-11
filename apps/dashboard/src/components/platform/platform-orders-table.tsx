'use client';

import { Receipt } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { Page, PlatformOrder } from '@mela/contracts';
import { ORDER_STATUS_LABELS } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Breakable } from '@mela/ui';
import type { Route } from 'next';
import NextLink from 'next/link';

import { ORDER_STATUS_COLORS, PAYMENT_PROVIDER_LABELS } from '../../lib/labels/order-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { Empty, type Dated } from './platform-table-parts';

export type OrdersTableProps = { page: Page<Dated<PlatformOrder>> };

/** Who took the money, above their own id for it, for support to look up there. */
function PaymentCell({ payment }: Pick<PlatformOrder, 'payment'>) {
  return payment ? (
    <span className="flex flex-col">
      <span className="text-xs text-muted">{PAYMENT_PROVIDER_LABELS[payment.provider]}</span>
      <Breakable className="font-mono text-xs" value={payment.reference} />
    </span>
  ) : (
    <span className="text-muted">Free</span>
  );
}

export function OrdersTable({ page }: OrdersTableProps) {
  const columns: DataColumn<Dated<PlatformOrder>>[] = [
    {
      id: 'code',
      /*
       * Off the card. A ledger line holds about two pieces before it wraps, and on a console
       * that spans every organiser the event an order belongs to is worth more than its code --
       * which is what the search box above is for, and which the row still carries as its link.
       */
      card: 'off',
      header: 'Order',
      isRowHeader: true,
      cell: ({ code, kind }) => (
        <span className="flex items-center gap-2">
          <span className="font-mono font-medium">{code}</span>
          {kind === 'GUEST' && (
            <Chip size="sm" variant="soft">
              Guest
            </Chip>
          )}
        </span>
      ),
    },
    {
      id: 'buyer',
      card: 'title',
      header: 'Buyer',
      cell: ({ buyerName, buyerEmail }) => (
        <span className="flex flex-col whitespace-normal">
          <span>{buyerName}</span>
          <Breakable className="on-card-hidden text-xs text-muted" value={buyerEmail} />
        </span>
      ),
    },
    {
      id: 'event',
      card: 'meta',
      header: 'Event',
      from: 'wide',
      cell: ({ eventName, organizationId, organizationName }) => (
        <span className="flex flex-col whitespace-normal">
          <span>{eventName}</span>
          <NextLink
            className="on-card-hidden text-xs text-muted hover:underline"
            href={`/platform/organizations/${organizationId}` as Route}
          >
            {organizationName}
          </NextLink>
        </span>
      ),
    },
    {
      id: 'total',
      card: 'amount',
      header: 'Total',
      align: 'end',
      cell: ({ total, platformFee }) => (
        <span className="flex flex-col items-end tabular-nums">
          <span>{formatMoney(total)}</span>
          <span className="on-card-hidden text-xs text-muted">{formatMoney(platformFee)} fee</span>
        </span>
      ),
    },
    {
      id: 'status',
      card: 'state',
      header: 'Status',
      from: 'roomy',
      cell: ({ status }) => (
        <Chip color={ORDER_STATUS_COLORS[status]} size="sm" variant="soft">
          {ORDER_STATUS_LABELS[status]}
        </Chip>
      ),
    },
    {
      id: 'payment',
      card: 'off',
      header: 'Payment',
      from: 'widest',
      cell: ({ payment }) => <PaymentCell payment={payment} />,
    },
    {
      id: 'paid',
      card: 'meta',
      header: 'Paid',
      from: 'widest',
      cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
    },
  ];

  return (
    <DataGrid
      columns={columns}
      empty={<Empty icon={Receipt} title="No orders match" />}
      getRowId={({ id }) => id}
      label="Orders"
      page={page}
    />
  );
}
