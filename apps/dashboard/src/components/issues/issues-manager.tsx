'use client';

import { Flag, Plus } from '@gravity-ui/icons';
import { Button, Chip } from '@heroui/react';
import type { IssueCounts, IssueList, IssueSummary } from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';

import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { ListPage } from '../../shared/data/list-page';
import { ListScope } from '../../shared/data/list-scope';
import { ListToolbar, type ListFilter } from '../../shared/data/list-toolbar';

import { IssueDrawer, useOpenIssue } from './issue-drawer';
import { ISSUE_STATUS_COLORS, issueKindFilter, issueStatusFilter } from './issue-labels';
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
  const t = useTranslations('issue');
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
      {t('logItem')}
    </Button>
  );

  const columns: DataColumn<IssueRow>[] = [
    {
      id: 'summary',
      header: t('column.report'),
      isRowHeader: true,
      cell: (issue) => (
        <span className="flex flex-col whitespace-normal">
          <span className="flex flex-wrap items-center gap-2">
            {issue.priority === 'URGENT' && (
              <Chip color="danger" size="sm" variant="soft">
                {t('urgent')}
              </Chip>
            )}
            <span className="font-medium">{issue.summary}</span>
          </span>
          <span className="text-xs text-muted">
            <span className="font-mono">{issue.reference}</span> · {t(`kind.${issue.kind}`)}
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
            header: t('column.event'),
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
      header: t('column.from'),
      from: 'wide',
      cell: ({ reporterName, source }) => (
        <span className="whitespace-normal">
          {source === 'STAFF' ? t('yourTeam') : reporterName}
        </span>
      ),
    },
    {
      id: 'assignee',
      card: 'off' as const,
      header: t('column.assigned'),
      from: 'wide',
      cell: ({ assigneeName }) => assigneeName || <span className="text-muted">{t('nobody')}</span>,
    },
    {
      id: 'status',
      card: 'state' as const,
      header: t('column.status'),
      cell: ({ status, needsReply }) => (
        <span className="flex flex-col items-start gap-1">
          <Chip color={ISSUE_STATUS_COLORS[status]} size="sm" variant="soft">
            {t(`status.${status}`)}
          </Chip>
          {needsReply && status !== 'CLOSED' && (
            <span className="text-xs text-warning">{t('waiting')}</span>
          )}
        </span>
      ),
    },
    {
      id: 'activity',
      card: 'meta' as const,
      header: t('column.activity'),
      from: 'roomy',
      cell: ({ when }) => <span className="text-sm tabular-nums">{when}</span>,
    },
  ];

  return (
    <ListPage aria-label={t('title')}>
      {header}
      {page.total === 0 && !isFiltered ? (
        <EmptyState action={logButton} icon={Flag} size="lg" title={t('noneTitle')}>
          {t('noneHint')}
        </EmptyState>
      ) : (
        <ListScope>
          <ListToolbar
            filters={[
              ...(eventFilter ? [eventFilter] : []),
              issueStatusFilter(t),
              issueKindFilter(t),
            ]}
            searchLabel={t('search')}
          >
            <span className="hidden text-sm text-muted tabular-nums lg:inline">
              {t('toDo', { count: counts.active })}
              {counts.needsReply > 0 && t('waitingCount', { count: counts.needsReply })}
            </span>
            {logButton}
          </ListToolbar>
          <DataGrid
            columns={columns}
            empty={
              <EmptyState isPlain icon={Flag} size="sm" title={t('noMatch')}>
                {t('noMatchHint')}
              </EmptyState>
            }
            getRowId={({ id }) => id}
            label={t('reports')}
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
