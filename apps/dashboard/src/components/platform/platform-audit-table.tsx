'use client';

import { ClockArrowRotateLeft } from '@gravity-ui/icons';
import type { Page, PlatformAuditEntry } from '@mela/contracts';
import { Breakable } from '@mela/ui';
import type { Route } from 'next';
import NextLink from 'next/link';

import { PLATFORM_ACTION_LABELS } from '../../lib/labels/platform-labels';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';

import { Empty, LINK, type Dated } from './platform-table-parts';

export type AuditTableProps = { page: Page<Dated<PlatformAuditEntry>> };

export function AuditTable({ page }: AuditTableProps) {
  const columns: DataColumn<Dated<PlatformAuditEntry>>[] = [
    {
      id: 'what',
      header: 'What happened',
      isRowHeader: true,
      cell: (entry) => <AuditSentence entry={entry} />,
    },
    {
      id: 'who',
      header: 'Who',
      from: 'wide',
      cell: ({ actorName, actorEmail }) => (
        <span className="flex flex-col whitespace-normal">
          <span>{actorName}</span>
          <Breakable className="on-card-hidden text-xs text-muted" value={actorEmail} />
        </span>
      ),
    },
    {
      id: 'when',
      header: 'When',
      from: 'roomy',
      cell: ({ when }) => <span className="whitespace-nowrap text-muted">{when}</span>,
    },
  ];

  return (
    <DataGrid
      columns={columns}
      empty={<Empty icon={ClockArrowRotateLeft} title="Nothing matches" />}
      getRowId={({ id }) => id}
      label="Platform log"
      page={page}
    />
  );
}

export type AuditSentenceProps = { entry: PlatformAuditEntry };

/** "Suspended Riverside Events", with the reason and any details under it. */
export function AuditSentence({ entry }: AuditSentenceProps) {
  const href =
    entry.targetType === 'ORGANIZATION'
      ? `/platform/organizations/${entry.targetId}`
      : entry.targetType === 'USER'
        ? `/platform/users/${entry.targetId}`
        : entry.targetType === 'COMPLAINT'
          ? `/platform/complaints/${entry.targetId}`
          : null;
  const details = Object.entries(entry.details ?? {}).filter(([key]) => key !== 'organizationId');

  return (
    <span className="flex flex-col whitespace-normal">
      <span>
        {PLATFORM_ACTION_LABELS[entry.action]}{' '}
        {href ? (
          <NextLink className={LINK} href={href as Route}>
            {entry.targetLabel}
          </NextLink>
        ) : (
          <span className="font-medium">{entry.targetLabel}</span>
        )}
      </span>
      {entry.reason && <span className="text-sm text-muted">“{entry.reason}”</span>}
      {details.length > 0 && (
        <span className="on-card-hidden text-xs text-muted">
          {details.map(([key, value]) => `${humanize(key)}: ${value}`).join(' · ')}
        </span>
      )}
    </span>
  );
}

function humanize(key: string): string {
  const words = key.replace(/([A-Z])/g, ' $1').toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
}
