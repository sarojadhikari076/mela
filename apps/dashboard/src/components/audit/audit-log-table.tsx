'use client';

import { ClockArrowRotateLeft } from '@gravity-ui/icons';
import type { AuditEntry, Page } from '@ticketpulse/contracts';
import { EmptyState } from '@ticketpulse/ui';

import { describeAuditEntry } from '../../lib/labels/audit-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

/** Formatted on the server, because browsers name timezones differently. */
export type AuditRow = AuditEntry & { when: string };

const COLUMNS: DataColumn<AuditRow>[] = [
  {
    id: 'what',
    header: 'What happened',
    isRowHeader: true,
    cell: (entry) => (
      <span className="block whitespace-normal">
        {describeAuditEntry(entry)}
        <span className="block text-xs text-muted sm:hidden">{entry.when}</span>
      </span>
    ),
  },
  {
    id: 'who',
    header: 'Who',
    cell: ({ actorName, actorEmail, ip }) => (
      <>
        {actorName}
        <span className="block text-xs break-all text-muted">
          {actorEmail}
          {ip && ` · ${ip}`}
        </span>
      </>
    ),
  },
  {
    id: 'when',
    header: 'When',
    from: 'sm',
    cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
  },
];

export type AuditLogTableProps = { page: Page<AuditRow>; isFiltered: boolean };

export function AuditLogTable({ page, isFiltered }: AuditLogTableProps) {
  return (
    <DataGrid
      columns={COLUMNS}
      empty={
        <EmptyState isPlain icon={ClockArrowRotateLeft} size="sm" title="Nothing here yet">
          {isFiltered
            ? 'Try another search or category.'
            : 'Changes to your team and events will appear as they happen.'}
        </EmptyState>
      }
      getRowId={({ id }) => id}
      label="Audit log"
      page={page}
    />
  );
}
