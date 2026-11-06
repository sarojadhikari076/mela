'use client';

import {
  ArrowRotateLeft,
  CircleCheck,
  PaperPlane,
  TriangleExclamation,
  Xmark,
} from '@gravity-ui/icons';
import { Button, Label, ListBox, Select, Spinner } from '@heroui/react';
import { attempt, issuesControllerUpdate } from '@ticketpulse/api-client';
import {
  issueDetailSchema,
  ITEM_KINDS,
  type IssueDetail,
  type IssueStatus,
  type IssueSummary,
  type UpdateIssue,
} from '@ticketpulse/contracts';
import { Problem } from '@ticketpulse/ui';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { NO_SELECTION } from '../../shared/forms/form-select-field';

const CONFLICT = 'Someone else changed this report. Close this and open it again.';

type Assignee = { userId: string; name: string };

const STATUS_ACTIONS: Record<IssueStatus, { to: IssueStatus; label: string }[]> = {
  OPEN: [
    { to: 'IN_PROGRESS', label: 'Start' },
    { to: 'RESOLVED', label: 'Resolve' },
    { to: 'CLOSED', label: 'Close' },
  ],
  IN_PROGRESS: [
    { to: 'RESOLVED', label: 'Resolve' },
    { to: 'CLOSED', label: 'Close' },
  ],
  RESOLVED: [{ to: 'OPEN', label: 'Reopen' }],
  CLOSED: [{ to: 'OPEN', label: 'Reopen' }],
};

const ACTION_ICONS: Record<IssueStatus, typeof CircleCheck> = {
  OPEN: ArrowRotateLeft,
  IN_PROGRESS: PaperPlane,
  RESOLVED: CircleCheck,
  CLOSED: Xmark,
};

export type TriageProps = {
  issue: IssueDetail;
  organizationId: string;
  assignees: Assignee[];
  candidates: IssueSummary[];
  onChange: (issue: IssueDetail) => void;
};

/**
 * What the team changes about a report: its status, who is on it, and which found item a lost one
 * matches. Every change sends the version it was read at, so two people triaging at once can't
 * both win.
 */
export function Triage({ issue, organizationId, assignees, candidates, onChange }: TriageProps) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function update(change: UpdateIssue, key: string) {
    setPending(key);
    setError(null);

    const result = await attempt(() =>
      issuesControllerUpdate({
        client: browserApi,
        path: { orgId: organizationId, issueId: issue.id },
        headers: { 'If-Match': String(issue.version) },
        body: change,
      }),
    );

    setPending(null);

    if (!result.ok) {
      setError(result.status === 409 ? CONFLICT : result.message);
      return;
    }

    onChange(issueDetailSchema.parse(result.data));
  }

  const linkable = ITEM_KINDS.includes(issue.kind);

  return (
    <div className="flex flex-col gap-4">
      {error && <Problem message={error} />}
      <div className="flex flex-wrap gap-2">
        {STATUS_ACTIONS[issue.status].map(({ to, label }) => {
          const Icon = ACTION_ICONS[to];

          return (
            <Button
              key={to}
              isPending={pending === to}
              size="sm"
              variant={to === 'RESOLVED' ? 'primary' : 'secondary'}
              onPress={() => void update({ status: to }, to)}
            >
              {({ isPending }) => (
                <>
                  {isPending ? <Spinner color="current" size="sm" /> : <Icon aria-hidden />}
                  {label}
                </>
              )}
            </Button>
          );
        })}
        <Button
          isPending={pending === 'priority'}
          size="sm"
          variant="ghost"
          onPress={() =>
            void update({ priority: issue.priority === 'URGENT' ? 'NORMAL' : 'URGENT' }, 'priority')
          }
        >
          <TriangleExclamation aria-hidden />
          {issue.priority === 'URGENT' ? 'Not urgent' : 'Mark urgent'}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          fullWidth
          isDisabled={pending !== null}
          value={issue.assigneeId ?? NO_SELECTION}
          onChange={(value) =>
            void update({ assigneeId: value === NO_SELECTION ? null : String(value) }, 'assignee')
          }
        >
          <Label>Assigned to</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id={NO_SELECTION} textValue="Nobody">
                Nobody
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {assignees.map(({ userId, name }) => (
                <ListBox.Item key={userId} id={userId} textValue={name}>
                  {name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        {linkable && (
          <Select
            fullWidth
            isDisabled={pending !== null}
            value={issue.related?.id ?? NO_SELECTION}
            onChange={(value) =>
              void update({ relatedIssueId: value === NO_SELECTION ? null : String(value) }, 'link')
            }
          >
            <Label>
              {issue.kind === 'LOST_ITEM' ? 'Matches a found item' : 'Matches a lost report'}
            </Label>
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id={NO_SELECTION} textValue="Not matched">
                  Not matched
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {[
                  ...(issue.related && !candidates.some(({ id }) => id === issue.related?.id)
                    ? [
                        {
                          id: issue.related.id,
                          reference: issue.related.reference,
                          summary: issue.related.summary,
                        },
                      ]
                    : []),
                  ...candidates,
                ].map(({ id, reference, summary }) => (
                  <ListBox.Item key={id} id={id} textValue={`${reference} ${summary}`}>
                    <span className="flex flex-col">
                      <span className="font-mono text-xs">{reference}</span>
                      <span>{summary}</span>
                    </span>
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
        )}
      </div>
    </div>
  );
}
