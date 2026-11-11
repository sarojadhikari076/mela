'use client';

import { Persons } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import { ordersControllerExportAttendees } from '@mela/api-client';
import type { Attendee, Page } from '@mela/contracts';
import { Breakable, EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { browserApi } from '../../lib/browser/browser-api';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { DownloadButton } from '../../shared/data/download-button';

import { OrderDrawer, useOpenOrder } from './order-drawer';

type AttendeeWords = ReturnType<typeof useTranslations<'attendee'>>;

const columns = (t: AttendeeWords): DataColumn<Attendee>[] => [
  {
    id: 'holderName',
    header: t('column.name'),
    isRowHeader: true,
    cell: ({ holderName, buyerName, email, isGuest }) => (
      <>
        <span className="font-medium">{holderName}</span>
        {isGuest && (
          <Chip className="ml-2" size="sm" variant="soft">
            {t('guest')}
          </Chip>
        )}
        <Breakable className="block text-xs text-muted" value={email} />
        {holderName !== buyerName && (
          <span className="block text-xs text-muted">{t('bookedBy', { name: buyerName })}</span>
        )}
      </>
    ),
  },
  { id: 'ticketName', header: t('column.ticket'), cell: ({ ticketName }) => ticketName },
  {
    id: 'manualCode',
    card: 'meta',
    header: t('column.doorCode'),
    from: 'roomy',
    cell: ({ manualCode }) => <span className="font-mono text-xs">{manualCode}</span>,
  },
  { id: 'orderCode', header: t('column.order'), from: 'wide', cell: ({ orderCode }) => orderCode },
  {
    id: 'status',
    card: 'state',
    header: t('column.status'),
    from: 'roomy',
    cell: ({ status }) => (
      <Chip color={status === 'VALID' ? 'success' : 'default'} size="sm" variant="soft">
        {status === 'VALID' ? t('valid') : t('void')}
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
  const t = useTranslations('attendee');
  const { orderId, open, close } = useOpenOrder();

  return (
    <>
      <DataGrid
        columns={columns(t)}
        empty={
          <EmptyState isPlain icon={Persons} size="sm" title={t('empty.title')}>
            {isFiltered ? t('empty.filtered') : t('empty.none')}
          </EmptyState>
        }
        getRowId={({ id }) => id}
        label={t('label')}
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
