'use client';

import { Comments } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { ComplaintStatus, Page, PlatformComplaint } from '@mela/contracts';
import type { Route } from 'next';
import NextLink from 'next/link';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { Empty, LINK, type Dated } from './platform-table-parts';

export const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  OPEN: 'Waiting for us',
  ANSWERED: 'Answered',
  RESOLVED: 'Resolved',
};

export const COMPLAINT_CATEGORY_LABELS = {
  TICKETS: 'Tickets or getting in',
  REFUND: 'A refund',
  EVENT: 'An event or organiser',
  PAYMENT: 'A payment',
  PRIVACY: 'Personal data',
  OTHER: 'Something else',
} as const;

/** A complaint's row: `when` is when it is due, formatted on the server. */
export type ComplaintsTableProps = { page: Page<Dated<PlatformComplaint>> };

export function ComplaintsTable({ page }: ComplaintsTableProps) {
  const columns: DataColumn<Dated<PlatformComplaint>>[] = [
    {
      id: 'reference',
      header: 'Complaint',
      isRowHeader: true,
      cell: ({ id, reference, name, category }) => (
        <span className="flex flex-col whitespace-normal">
          <NextLink className={LINK} href={`/platform/complaints/${id}` as Route}>
            {reference}
          </NextLink>
          <span className="text-xs text-muted">
            {name} · {COMPLAINT_CATEGORY_LABELS[category]}
          </span>
        </span>
      ),
    },
    {
      id: 'status',
      card: 'meta',
      header: 'Status',
      cell: ({ status, isOverdue }) => (
        <span className="flex flex-wrap gap-1">
          <Chip color={status === 'RESOLVED' ? 'success' : 'default'} size="sm" variant="soft">
            {COMPLAINT_STATUS_LABELS[status]}
          </Chip>
          {isOverdue && (
            <Chip color="danger" size="sm" variant="soft">
              Overdue
            </Chip>
          )}
        </span>
      ),
    },
    {
      id: 'organization',
      card: 'meta',
      header: 'About',
      from: 'wide',
      cell: ({ organizationName, orderCode }) => (
        <span className="text-muted">
          {[organizationName, orderCode].filter(Boolean).join(' · ') || '—'}
        </span>
      ),
    },
    {
      id: 'assignee',
      card: 'meta',
      header: 'With',
      from: 'roomy',
      cell: ({ assigneeName }) => (
        <span className="text-muted">{assigneeName ?? 'Nobody yet'}</span>
      ),
    },
    {
      id: 'due',
      card: 'meta',
      header: 'Due',
      cell: ({ when }) => <span className="whitespace-nowrap">{when}</span>,
    },
  ];

  return (
    <DataGrid
      columns={columns}
      empty={<Empty icon={Comments} title="No complaints here" />}
      getRowId={({ id }) => id}
      label="Complaints"
      page={page}
      rowHref={({ id }) => `/platform/complaints/${id}`}
    />
  );
}
