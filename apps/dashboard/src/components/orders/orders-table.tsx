'use client';

import { Receipt } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { OrderSummary, Page } from '@ticketpulse/contracts';
import { formatCount, formatMoney } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';
import type { Route } from 'next';

import { DataGrid, type DataColumn } from '../data/data-grid';
import { TextLink } from '../text-link';
import { ORDER_STATUS_COLORS, ORDER_STATUS_LABELS } from './order-labels';

/** Formatted on the server, because browsers name timezones differently. */
export type OrderRow = OrderSummary & { when: string };

const orderHref = ({ eventId, id }: OrderRow) => `/events/${eventId}/orders/${id}`;

const COLUMNS: DataColumn<OrderRow>[] = [
  {
    id: 'code',
    header: 'Order',
    isRowHeader: true,
    allowsSorting: true,
    cell: (order) => (
      <TextLink
        className="font-medium whitespace-nowrap no-underline hover:underline"
        href={orderHref(order) as Route}
      >
        {order.code}
      </TextLink>
    ),
  },
  {
    id: 'buyer',
    header: 'Buyer',
    allowsSorting: true,
    cell: ({ buyerName, email }) => (
      <>
        {buyerName}
        <span className="block text-xs break-all text-muted">{email}</span>
      </>
    ),
  },
  {
    id: 'items',
    header: 'Items',
    from: 'md',
    align: 'end',
    cell: ({ itemCount }) => <span className="tabular-nums">{formatCount(itemCount)}</span>,
  },
  {
    id: 'total',
    header: 'Total',
    align: 'end',
    allowsSorting: true,
    cell: ({ total }) => <span className="tabular-nums">{formatMoney(total)}</span>,
  },
  {
    id: 'status',
    header: 'Status',
    from: 'sm',
    cell: ({ status }) => (
      <Chip color={ORDER_STATUS_COLORS[status]} size="sm" variant="soft">
        {ORDER_STATUS_LABELS[status]}
      </Chip>
    ),
  },
  {
    id: 'paidAt',
    header: 'Paid',
    from: 'sm',
    allowsSorting: true,
    cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
  },
];

const EVENT_COLUMN: DataColumn<OrderRow> = {
  id: 'event',
  header: 'Event',
  from: 'lg',
  cell: ({ eventName }) => eventName,
};

export function OrdersTable({
  page,
  showEvent = false,
  isFiltered,
}: {
  page: Page<OrderRow>;
  /** On the organisation's list, where orders come from many events. */
  showEvent?: boolean;
  isFiltered: boolean;
}) {
  const [code, buyer, ...rest] = COLUMNS as [
    DataColumn<OrderRow>,
    DataColumn<OrderRow>,
    ...DataColumn<OrderRow>[],
  ];

  return (
    <DataGrid
      columns={showEvent ? [code, buyer, EVENT_COLUMN, ...rest] : COLUMNS}
      defaultSort={{ column: 'paidAt', direction: 'desc' }}
      empty={
        <EmptyState isPlain icon={Receipt} size="sm" title="No orders found">
          {isFiltered ? 'Try another search or status.' : 'Orders appear here as tickets sell.'}
        </EmptyState>
      }
      getRowId={({ id }) => id}
      label="Orders"
      page={page}
      rowHref={orderHref}
    />
  );
}
