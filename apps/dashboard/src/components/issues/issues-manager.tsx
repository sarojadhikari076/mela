'use client';

import { Flag, Plus } from '@gravity-ui/icons';
import { Button, Chip } from '@heroui/react';
import type { IssueCounts, IssueList, IssueSummary } from '@mela/contracts';
import { formatCount } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { ListPage } from '../../shared/data/list-page';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar, type ListFilter } from '../../shared/data/list-toolbar';

import { IssueDrawer, useOpenIssue } from './issue-drawer';
import {
  ISSUE_KIND_FILTER,
  ISSUE_KIND_LABELS,
  ISSUE_STATUS_COLORS,
  ISSUE_STATUS_FILTER,
  ISSUE_STATUS_LABELS,
} from './issue-labels';
import { LogIssueDrawer } from './log-issue-drawer';

/** Formatted on the server, because Node and browsers name time zones differently. */
export type IssueRow = IssueSummary & { when: string };

export type IssuesManagerProps = {
  /** The page's header, inside the list so the table takes only the height left over. */
  header?: ReactNode;
  organizationId: string;
  /** Set on an event's own page, where the team can log items for it. */
  eventId: string | null;
  page: Omit<IssueList, 'items'> & { items: IssueRow[] };
  counts: IssueCounts;
  eventFilter?: ListFilter;
  showEvent: boolean;
  isFiltered: boolean;
};

/** The inbox, across the organisation or for one event. A row opens the report's drawer. */
export function IssuesManager({
  organizationId,
  eventId,
  page,
  counts,
  eventFilter,
  showEvent,
  isFiltered,
  header,
}: IssuesManagerProps) {
  const router = useRouter();
  const { issueId, open, close } = useOpenIssue();
  const [isLogging, setIsLogging] = useState(false);

  const logButton = eventId && (
    <Button
      variant="secondary"
      onPress={() => {
        setIsLogging(true);
      }}
    >
      <Plus aria-hidden />
      Log an item
    </Button>
  );

  const columns: DataColumn<IssueRow>[] = [
    {
      id: 'summary',
      header: 'Report',
      isRowHeader: true,
      cell: (issue) => (
        <span className="flex flex-col whitespace-normal">
          <span className="flex flex-wrap items-center gap-2">
            {issue.priority === 'URGENT' && (
              <Chip color="danger" size="sm" variant="soft">
                Urgent
              </Chip>
            )}
            <span className="font-medium">{issue.summary}</span>
          </span>
          <span className="text-xs text-muted">
            <span className="font-mono">{issue.reference}</span> · {ISSUE_KIND_LABELS[issue.kind]}
            {issue.item && ` · ${issue.item}`}
          </span>
        </span>
      ),
    },
    ...(showEvent
      ? [
          {
            id: 'event',
            card: 'meta' as const,
            header: 'Event',
            from: 'widest' as const,
            cell: ({ eventName }: IssueSummary) => (
              <span className="whitespace-normal">{eventName}</span>
            ),
          },
        ]
      : []),
    {
      id: 'reporter',
      card: 'meta' as const,
      header: 'From',
      from: 'wide',
      cell: ({ reporterName, source }) => (
        <span className="whitespace-normal">{source === 'STAFF' ? 'Your team' : reporterName}</span>
      ),
    },
    {
      id: 'assignee',
      card: 'off' as const,
      header: 'Assigned',
      from: 'wide',
      cell: ({ assigneeName }) => assigneeName || <span className="text-muted">Nobody</span>,
    },
    {
      id: 'status',
      card: 'state' as const,
      header: 'Status',
      cell: ({ status, needsReply }) => (
        <span className="flex flex-col items-start gap-1">
          <Chip color={ISSUE_STATUS_COLORS[status]} size="sm" variant="soft">
            {ISSUE_STATUS_LABELS[status]}
          </Chip>
          {needsReply && status !== 'CLOSED' && (
            <span className="text-xs text-warning">Waiting for a reply</span>
          )}
        </span>
      ),
    },
    {
      id: 'activity',
      card: 'meta' as const,
      header: 'Last activity',
      from: 'roomy',
      cell: ({ when }) => <span className="text-sm tabular-nums">{when}</span>,
    },
  ];

  return (
    <ListPage aria-label="Issues">
      {header}
      {page.total === 0 && !isFiltered ? (
        <EmptyState action={logButton} icon={Flag} size="lg" title="Nothing to deal with">
          Lost property and problems that attendees report from the event page appear here, with a
          private thread for each.
        </EmptyState>
      ) : (
        <ListScope>
          <ListToolbar
            filters={[
              ...(eventFilter ? [eventFilter] : []),
              ISSUE_STATUS_FILTER,
              ISSUE_KIND_FILTER,
            ]}
            searchLabel="Search reports"
          >
            <span className="hidden text-sm text-muted tabular-nums lg:inline">
              {formatCount(counts.active)} to do
              {counts.needsReply > 0 && `, ${formatCount(counts.needsReply)} waiting for a reply`}
            </span>
            {logButton}
          </ListToolbar>
          <DataGrid
            columns={columns}
            empty={
              <EmptyState isPlain icon={Flag} size="sm" title="No reports match">
                Try another search, or choose Everything as the status.
              </EmptyState>
            }
            getRowId={({ id }) => id}
            label="Reports"
            page={page}
            onRowAction={({ id }) => {
              open(id);
            }}
          />
        </ListScope>
      )}

      {issueId && (
        <IssueDrawer
          key={issueId}
          issueId={issueId}
          organizationId={organizationId}
          onClose={close}
          onOpen={open}
        />
      )}
      {isLogging && eventId && (
        <LogIssueDrawer
          eventId={eventId}
          organizationId={organizationId}
          onClose={() => {
            setIsLogging(false);
          }}
          onSaved={(id) => {
            setIsLogging(false);
            router.refresh();
            open(id);
          }}
        />
      )}
    </ListPage>
  );
}
