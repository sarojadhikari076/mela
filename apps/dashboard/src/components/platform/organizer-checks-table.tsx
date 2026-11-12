'use client';

import { ShieldCheck } from '@gravity-ui/icons';
import { Chip } from '@heroui/react';
import type { OrganizerCheckRow, Page } from '@mela/contracts';
import type { Route } from 'next';
import NextLink from 'next/link';

import { CHECK_STATUS_COLORS, CHECK_STATUS_LABELS } from '../../lib/labels/platform-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { Empty, LINK, type Dated } from './platform-table-parts';

const COLUMNS: DataColumn<Dated<OrganizerCheckRow>>[] = [
  {
    id: 'organization',
    header: 'Organisation',
    isRowHeader: true,
    cell: ({ organization }) => (
      <NextLink className={LINK} href={`/platform/checks/${organization.id}` as Route}>
        {organization.name}
      </NextLink>
    ),
  },
  {
    id: 'legalName',
    header: 'Legal name',
    cell: ({ legalName, kind }) => (
      <span className="flex flex-col">
        <span>{legalName}</span>
        <span className="text-xs text-muted">{kind === 'COMPANY' ? 'Company' : 'Person'}</span>
      </span>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    cell: ({ status }) => (
      <Chip color={CHECK_STATUS_COLORS[status]} size="sm" variant="soft">
        {CHECK_STATUS_LABELS[status]}
      </Chip>
    ),
  },
  {
    id: 'submittedAt',
    header: 'Sent',
    from: 'roomy',
    cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
  },
];

export type OrganizerChecksTableProps = { page: Page<Dated<OrganizerCheckRow>> };

export function OrganizerChecksTable({ page }: OrganizerChecksTableProps) {
  return (
    <DataGrid
      columns={COLUMNS}
      empty={<Empty icon={ShieldCheck} title="No checks" />}
      getRowId={({ organization }) => organization.id}
      label="Organiser checks"
      page={page}
      rowHref={({ organization }) => `/platform/checks/${organization.id}`}
    />
  );
}
