'use client';

import { Receipt } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import { ordersControllerExportOrders } from '@ticketpulse/api-client';
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUSES,
  type OrderSummary,
  type Page,
} from '@ticketpulse/contracts';
import { formatCount, formatMoney } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';
import type { MouseEvent } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ORDER_STATUS_COLORS } from '../../lib/labels/order-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { DownloadButton } from '../../shared/data/download-button';
import { useList } from '../../shared/data/list-scope';

import { OrderDrawer, useOpenOrder } from './order-drawer';

/** Formatted on the server, because browsers name timezones differently. */
export type OrderRow = OrderSummary & { when: string };

export type OrderLinkProps = { order: OrderRow; onOpen: (id: string) => void };

/** A real link, so an order can open in a new tab. A plain click opens the drawer here. */
function OrderLink({ order, onOpen }: OrderLinkProps) {
  function open(event: MouseEvent) {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey) {
      event.preventDefault();
      onOpen(order.id);
    }
  }

  return (
    <a
      className="font-medium whitespace-nowrap hover:underline"
      href={`?order=${order.id}`}
      onClick={open}
    >
      {order.code}
    </a>
  );
}

const COLUMNS: DataColumn<OrderRow>[] = [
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

export type OrdersDownloadProps = {
  organizationId: string;
  eventId?: string;
};

/** Everything the filters match, not only this page, to match what the toolbar says. */
export function OrdersDownload({ organizationId, eventId }: OrdersDownloadProps) {
  const { params } = useList();

  return (
    <DownloadButton
      fileName="orders"
      request={() =>
        ordersControllerExportOrders({
          client: browserApi,
          path: { orgId: organizationId },
          query: {
            q: params.get('q') ?? undefined,
            status: ORDER_STATUSES.find((status) => status === params.get('status')),
            eventId: eventId ?? params.get('eventId') ?? undefined,
          },
          parseAs: 'text',
        })
      }
    />
  );
}

const EVENT_COLUMN: DataColumn<OrderRow> = {
  id: 'event',
  header: 'Event',
  from: 'lg',
  cell: ({ eventName }) => eventName,
};

export type OrdersTableProps = {
  page: Page<OrderRow>;
  /** On the organisation's list, where orders come from many events. */
  showEvent?: boolean;
  isFiltered: boolean;
  organizationId: string;
  canReadHealth: boolean;
  canRefund: boolean;
};

export function OrdersTable({
  page,
  showEvent = false,
  isFiltered,
  organizationId,
  canReadHealth,
  canRefund,
}: OrdersTableProps) {
  const { orderId, open, close } = useOpenOrder();
  const [buyer, ...rest] = COLUMNS as [DataColumn<OrderRow>, ...DataColumn<OrderRow>[]];
  const code: DataColumn<OrderRow> = {
    id: 'code',
    header: 'Order',
    isRowHeader: true,
    allowsSorting: true,
    cell: (order) => <OrderLink order={order} onOpen={open} />,
  };

  return (
    <>
      <DataGrid
        columns={showEvent ? [code, buyer, EVENT_COLUMN, ...rest] : [code, buyer, ...rest]}
        defaultSort={{ column: 'paidAt', direction: 'desc' }}
        empty={
          <EmptyState isPlain icon={Receipt} size="sm" title="No orders found">
            {isFiltered ? 'Try another search or status.' : 'Orders appear here as tickets sell.'}
          </EmptyState>
        }
        getRowId={({ id }) => id}
        label="Orders"
        page={page}
        onRowAction={({ id }) => {
          open(id);
        }}
      />
      {orderId && (
        <OrderDrawer
          key={orderId}
          canReadHealth={canReadHealth}
          canRefund={canRefund}
          orderId={orderId}
          organizationId={organizationId}
          onClose={close}
        />
      )}
    </>
  );
}
