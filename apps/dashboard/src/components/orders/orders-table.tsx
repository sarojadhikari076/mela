'use client';

import { Receipt } from '@gravity-ui/icons';
import { ordersControllerExportOrders } from '@mela/api-client';
import { ORDER_STATUSES, type Page } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';
import { Breakable, EmptyState, STATUS_TONES, StatusChip } from '@mela/ui';
import { useTranslations } from 'next-intl';
import type { MouseEvent } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { type OrderWords } from '../../lib/labels/order-labels';
import type { OrderRow } from '../../lib/order-rows';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { DownloadButton } from '../../shared/data/download-button';
import { useList } from '../../shared/data/list-scope';

import { OrderDrawer, useOpenOrder } from './order-drawer';

export type { OrderRow };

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

/**
 * On a card this list reads as a ledger: the buyer's name leads, the total sits opposite it, and
 * the code, the count and the time share the muted line underneath. The email, or the phone of a
 * buyer who gave none, is the one thing that cannot fit that line, so it steps off the card and
 * stays in the table.
 */
const columns = (t: OrderWords): [DataColumn<OrderRow>, ...DataColumn<OrderRow>[]] => [
  {
    id: 'buyer',
    header: t('column.buyer'),
    allowsSorting: true,
    card: 'title',
    // A buyer who chose SMS has no email, so their number is how to reach them (decision 448). A
    // box office buyer may have given nothing at all, and says where they bought (decision 456).
    cell: ({ buyerName, email, phone, doorPayment }) => (
      <>
        {buyerName.trim() || t('walkUp')}
        <Breakable
          className="on-card-hidden block text-xs text-muted"
          value={[email || phone, doorPayment && t('atBoxOffice')].filter(Boolean).join(' · ')}
        />
      </>
    ),
  },
  {
    id: 'items',
    header: t('column.items'),
    from: 'wide',
    align: 'end',
    // The one piece the line can do without: the drawer and the Items column both have it, and
    // a wrapped ledger line costs more than a count is worth.
    card: 'off',
    cell: ({ itemCount }) => <span className="tabular-nums">{formatCount(itemCount)}</span>,
  },
  {
    id: 'total',
    header: t('column.total'),
    align: 'end',
    allowsSorting: true,
    card: 'amount',
    cell: ({ total }) => <span className="tabular-nums">{formatMoney(total)}</span>,
  },
  {
    id: 'status',
    header: t('column.status'),
    from: 'roomy',
    card: 'state',
    cell: ({ status }) => (
      <StatusChip tone={STATUS_TONES.order[status]}>{t(`status.${status}`)}</StatusChip>
    ),
  },
  {
    id: 'paidAt',
    header: t('column.paid'),
    from: 'roomy',
    allowsSorting: true,
    card: 'meta',
    cell: ({ when, whenShort }) => (
      <span className="whitespace-nowrap text-muted">
        <span className="on-card-hidden">{when}</span>
        <span className="on-card-only">{whenShort}</span>
      </span>
    ),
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
            from: params.get('from') ?? undefined,
            to: params.get('to') ?? undefined,
          },
          parseAs: 'text',
        })
      }
    />
  );
}

const eventColumn = (t: OrderWords): DataColumn<OrderRow> => ({
  id: 'event',
  header: t('column.event'),
  card: 'meta',
  // Inline, so on a card it stays on the muted line after its mark rather than dropping under it.
  cell: ({ eventName }) => (
    <span className="inline-block max-w-56 truncate align-bottom">{eventName}</span>
  ),
});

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
  const t = useTranslations('order');
  const { orderId, open, close } = useOpenOrder();
  const [buyer, ...rest] = columns(t);
  const code: DataColumn<OrderRow> = {
    id: 'code',
    header: t('column.order'),
    isRowHeader: true,
    allowsSorting: true,
    // The row header in the table, and the first thing on the muted line of the card: a buyer
    // recognises their own name before a code, so the name takes the card's first line.
    card: 'meta',
    cell: (order) => <OrderLink order={order} onOpen={open} />,
  };

  return (
    <>
      <DataGrid
        columns={showEvent ? [code, buyer, eventColumn(t), ...rest] : [code, buyer, ...rest]}
        defaultSort={{ column: 'paidAt', direction: 'desc' }}
        empty={
          <EmptyState isPlain icon={Receipt} size="sm" title={t('empty.title')}>
            {isFiltered ? t('empty.filtered') : t('empty.none')}
          </EmptyState>
        }
        getRowId={({ id }) => id}
        label={t('label')}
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
