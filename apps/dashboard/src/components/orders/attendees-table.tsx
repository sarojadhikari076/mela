'use client';

import { Persons } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import { ordersControllerExportAttendees } from '@ticketpulse/api-client';
import type { Attendee, Page } from '@ticketpulse/contracts';
import { EmptyState } from '@ticketpulse/ui';

import { browserApi } from '../../lib/browser/browser-api';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { DownloadButton } from '../../shared/data/download-button';

import { OrderDrawer, useOpenOrder } from './order-drawer';

const COLUMNS: DataColumn<Attendee>[] = [
  {
    id: 'holderName',
    header: 'Name',
    isRowHeader: true,
    cell: ({ holderName, buyerName, email, isGuest }) => (
      <>
        <span className="font-medium">{holderName}</span>
        {isGuest && (
          <Chip className="ml-2" size="sm" variant="soft">
            Guest
          </Chip>
        )}
        <span className="block text-xs break-all text-muted">{email}</span>
        {holderName !== buyerName && (
          <span className="block text-xs text-muted">Booked by {buyerName}</span>
        )}
      </>
    ),
  },
  { id: 'ticketName', header: 'Ticket', cell: ({ ticketName }) => ticketName },
  {
    id: 'manualCode',
    header: 'Door code',
    from: 'sm',
    cell: ({ manualCode }) => <span className="font-mono text-xs">{manualCode}</span>,
  },
  { id: 'orderCode', header: 'Order', from: 'md', cell: ({ orderCode }) => orderCode },
  {
    id: 'status',
    header: 'Status',
    from: 'sm',
    cell: ({ status }) => (
      <Chip color={status === 'VALID' ? 'success' : 'default'} size="sm" variant="soft">
        {status === 'VALID' ? 'Valid' : 'Void'}
      </Chip>
    ),
  },
];

export type AttendeesDownloadProps = {
  organizationId: string;
  eventId: string;
};

export function AttendeesDownload({ organizationId, eventId }: AttendeesDownloadProps) {
  return (
    <DownloadButton
      fileName="attendees"
      request={() =>
        ordersControllerExportAttendees({
          client: browserApi,
          path: { orgId: organizationId, eventId },
          parseAs: 'text',
        })
      }
    />
  );
}

export type AttendeesTableProps = {
  page: Page<Attendee>;
  organizationId: string;
  canReadHealth: boolean;
  canRefund: boolean;
  isFiltered: boolean;
};

/** Each row is one way in. Choosing one opens the order it came from. */
export function AttendeesTable({
  page,
  organizationId,
  canReadHealth,
  canRefund,
  isFiltered,
}: AttendeesTableProps) {
  const { orderId, open, close } = useOpenOrder();

  return (
    <>
      <DataGrid
        columns={COLUMNS}
        empty={
          <EmptyState isPlain icon={Persons} size="sm" title="Nobody found">
            {isFiltered
              ? 'Try another name, email or code.'
              : 'People appear here as tickets are issued.'}
          </EmptyState>
        }
        getRowId={({ id }) => id}
        label="Attendees"
        page={page}
        onRowAction={({ orderId: id }) => {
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
