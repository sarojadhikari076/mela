'use client';

import {
  ArrowRotateLeft,
  CircleCheck,
  Link as LinkIcon,
  PaperPlane,
  Receipt,
  TriangleExclamation,
  Xmark,
} from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerHeader,
  DrawerHeading,
  Label,
  ListBox,
  Radio,
  RadioGroup,
  Select,
  Skeleton,
  Spinner,
  TextArea,
  TextField,
  toast,
} from '@heroui/react';
import {
  attempt,
  issuesControllerAddMessage,
  issuesControllerAssignees,
  issuesControllerFind,
  issuesControllerList,
  issuesControllerUpdate,
} from '@ticketpulse/api-client';
import {
  ISSUE_TEXT_MAX,
  issueDetailSchema,
  issueListSchema,
  ITEM_KINDS,
  type IssueDetail,
  type IssueStatus,
  type IssueSummary,
  type UpdateIssue,
} from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { NO_SELECTION } from '../form-select-field';
import { FormError } from '../form-error';
import { useLiveSignal } from '../live/live-provider';
import { SideDrawer } from '../side-drawer';
import {
  ISSUE_KIND_LABELS,
  ISSUE_SOURCE_LABELS,
  ISSUE_STATUS_COLORS,
  ISSUE_STATUS_LABELS,
} from './issue-labels';

const ISSUE_PARAM = 'issue';
const LONDON = 'Europe/London';
const LINK_CANDIDATES = 50;

type Assignee = { userId: string; name: string };

/** The open report lives in the address, so the urgent email's link opens it. */
export function useOpenIssue() {
  const pathname = usePathname();
  const params = useSearchParams();

  const go = useCallback(
    (issueId: string | null) => {
      const next = new URLSearchParams(params);

      if (issueId) {
        next.set(ISSUE_PARAM, issueId);
      } else {
        next.delete(ISSUE_PARAM);
      }

      const query = next.toString();

      window.history.replaceState(null, '', `${pathname}${query ? `?${query}` : ''}`);
    },
    [params, pathname],
  );

  return {
    issueId: params.get(ISSUE_PARAM),
    open: go,
    close: useCallback(() => {
      go(null);
    }, [go]),
  };
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-sm break-words">{children}</dd>
    </div>
  );
}

function Thread({ issue }: { issue: IssueDetail }) {
  if (issue.messages.length === 0) {
    return <p className="text-sm text-muted">Nothing yet.</p>;
  }

  return (
    <ol aria-label="Conversation" className="flex flex-col gap-3">
      {issue.messages.map((message) =>
        message.authorType === 'SYSTEM' ? (
          <li key={message.id} className="text-xs text-muted">
            {message.body} · {formatDateTime(message.createdAt, { timeZone: LONDON })}
            {message.isInternal && ' · Team only'}
          </li>
        ) : (
          <li
            key={message.id}
            className={`flex flex-col gap-1 rounded-lg p-3 ${
              message.isInternal
                ? 'border border-dashed border-warning bg-surface'
                : message.authorType === 'REPORTER'
                  ? 'bg-default'
                  : 'border border-border bg-surface'
            }`}
          >
            <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="font-medium text-foreground">{message.authorName}</span>
              {message.authorType === 'REPORTER'
                ? 'Reporter'
                : message.isInternal
                  ? 'Note for the team'
                  : 'Reply'}
              <span>· {formatDateTime(message.createdAt, { timeZone: LONDON })}</span>
            </span>
            <p className="text-sm whitespace-pre-line break-words">{message.body}</p>
          </li>
        ),
      )}
    </ol>
  );
}

function Composer({
  issue,
  organizationId,
  onSaved,
}: {
  issue: IssueDetail;
  organizationId: string;
  onSaved: (issue: IssueDetail) => void;
}) {
  const canReply = issue.source !== 'STAFF' && issue.status !== 'CLOSED';
  const [mode, setMode] = useState<'reply' | 'note'>(canReply ? 'reply' : 'note');
  const [body, setBody] = useState('');
  // What's in the box now, which a reply can't read from its own render: the live update can show a
  // sent note before its request returns, and anything typed by then must survive the clear below.
  const latest = useRef('');
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const isNote = mode === 'note' || !canReply;

  const write = (text: string) => {
    latest.current = text;
    setBody(text);
  };

  async function send() {
    const body = latest.current;

    if (!body.trim()) {
      setError('Write a message');
      return;
    }

    setIsSending(true);
    setError(null);

    const result = await attempt(() =>
      issuesControllerAddMessage({
        client: browserApi,
        path: { orgId: organizationId, issueId: issue.id },
        body: { body, isInternal: isNote },
      }),
    );

    setIsSending(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    // Only what was sent is cleared. Someone may have started the next message already.
    if (latest.current === body) {
      write('');
    }

    toast.success(isNote ? 'Note added' : `Reply emailed to ${issue.reporterName}`);
    onSaved(issueDetailSchema.parse(result.data));
  }

  return (
    <div className="flex flex-col gap-3">
      {canReply && (
        <RadioGroup
          aria-label="Who sees it"
          orientation="horizontal"
          value={mode}
          onChange={(value) => {
            setMode(value === 'note' ? 'note' : 'reply');
          }}
        >
          {(
            [
              ['reply', `Reply to ${issue.reporterName}`],
              ['note', 'Note for the team'],
            ] as const
          ).map(([value, label]) => (
            <Radio key={value} value={value}>
              <Radio.Content>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                {label}
              </Radio.Content>
            </Radio>
          ))}
        </RadioGroup>
      )}
      {error && <FormError message={error} />}
      <TextField
        fullWidth
        isInvalid={Boolean(error)}
        maxLength={ISSUE_TEXT_MAX}
        value={body}
        onChange={write}
      >
        <Label>{isNote ? 'Note' : 'Reply'}</Label>
        <TextArea rows={4} />
      </TextField>
      <p className="text-xs text-muted">
        {isNote
          ? 'Only your team sees notes.'
          : `${issue.reporterName} is emailed this, and sees it on their report.`}
      </p>
      <Button className="self-start" isPending={isSending} onPress={() => void send()}>
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <PaperPlane aria-hidden />}
            {isNote ? 'Add note' : 'Send reply'}
          </>
        )}
      </Button>
    </div>
  );
}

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

function Triage({
  issue,
  organizationId,
  assignees,
  candidates,
  onChange,
}: {
  issue: IssueDetail;
  organizationId: string;
  assignees: Assignee[];
  candidates: IssueSummary[];
  onChange: (issue: IssueDetail) => void;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function update(change: UpdateIssue, key: string) {
    setPending(key);
    setError(null);

    const result = await attempt(() =>
      issuesControllerUpdate({
        client: browserApi,
        path: { orgId: organizationId, issueId: issue.id },
        headers: { 'If-Match': `"${String(issue.version)}"` },
        body: change,
      }),
    );

    setPending(null);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    onChange(issueDetailSchema.parse(result.data));
  }

  const linkable = ITEM_KINDS.includes(issue.kind);

  return (
    <div className="flex flex-col gap-4">
      {error && <FormError message={error} />}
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

export function IssueDrawer({
  organizationId,
  issueId,
  onOpen,
  onClose,
}: {
  organizationId: string;
  issueId: string;
  /** Opens another report, such as the one this is matched with. */
  onOpen: (issueId: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [issue, setIssue] = useState<IssueDetail | null>(null);
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [candidates, setCandidates] = useState<IssueSummary[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [loads, setLoads] = useState(0);

  useEffect(() => {
    const run = { isCurrent: true };
    // A function, so a read after an await isn't narrowed to the one before it.
    const isCurrent = () => run.isCurrent;
    const path = { orgId: organizationId, issueId };

    async function load() {
      const [found, people] = await Promise.all([
        attempt(() => issuesControllerFind({ client: browserApi, path })),
        attempt(() => issuesControllerAssignees({ client: browserApi, path })),
      ]);

      if (!isCurrent()) {
        return;
      }

      if (!found.ok) {
        setProblem(found.status === 404 ? 'This report can’t be found.' : found.message);
        return;
      }

      const detail = issueDetailSchema.parse(found.data);

      setProblem(null);
      setIssue(detail);
      setAssignees(people.ok ? (people.data?.items ?? []) : []);

      if (ITEM_KINDS.includes(detail.kind)) {
        const other = detail.kind === 'LOST_ITEM' ? 'FOUND_ITEM' : 'LOST_ITEM';
        const listed = await attempt(() =>
          issuesControllerList({
            client: browserApi,
            path: { orgId: organizationId },
            query: {
              eventId: detail.eventId,
              kind: other,
              status: 'ALL',
              pageSize: LINK_CANDIDATES,
            },
          }),
        );

        if (isCurrent() && listed.ok) {
          setCandidates(issueListSchema.parse(listed.data).items);
        }
      }
    }

    void load();

    return () => {
      run.isCurrent = false;
    };
  }, [organizationId, issueId, loads]);

  // Someone else replied or changed it. The composer keeps what's typed, because it's its own state.
  useLiveSignal(
    ({ topic, eventId }) => topic === 'issues' && (!issue || eventId === issue.eventId),
    () => {
      setLoads((count) => count + 1);
    },
  );

  const changed = (next: IssueDetail) => {
    setIssue(next);
    router.refresh();
  };

  return (
    <SideDrawer label={issue ? `Report ${issue.reference}` : 'Report'} width="lg" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>{issue?.summary ?? 'Report'}</DrawerHeading>
        {issue && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
            <Chip color={ISSUE_STATUS_COLORS[issue.status]} size="sm" variant="soft">
              {ISSUE_STATUS_LABELS[issue.status]}
            </Chip>
            {issue.priority === 'URGENT' && (
              <Chip color="danger" size="sm" variant="soft">
                Urgent
              </Chip>
            )}
            <span className="text-muted">
              {ISSUE_KIND_LABELS[issue.kind]} · <span className="font-mono">{issue.reference}</span>{' '}
              · {issue.eventName}
            </span>
          </div>
        )}
      </DrawerHeader>
      <DrawerBody>
        {problem ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm">{problem}</p>
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                setProblem(null);
                setLoads((count) => count + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : !issue ? (
          <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-4" role="status">
            <Skeleton className="h-8 w-full rounded-md" />
            <Skeleton className="h-32 w-full rounded-lg" />
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            <Triage
              assignees={assignees}
              candidates={candidates}
              issue={issue}
              organizationId={organizationId}
              onChange={changed}
            />

            <dl className="grid gap-3 rounded-lg border border-border p-4 sm:grid-cols-2">
              {issue.source === 'STAFF' ? (
                <Fact label="From">{ISSUE_SOURCE_LABELS.STAFF}</Fact>
              ) : (
                <>
                  <Fact label="Reported by">
                    {issue.reporterName}
                    <span className="block text-xs text-muted">
                      {ISSUE_SOURCE_LABELS[issue.source]}
                    </span>
                  </Fact>
                  <Fact label="Contact">
                    <a
                      className="underline underline-offset-4 break-all"
                      href={`mailto:${issue.reporterEmail}`}
                    >
                      {issue.reporterEmail}
                    </a>
                    {issue.reporterPhone && (
                      <a
                        className="block underline underline-offset-4"
                        href={`tel:${issue.reporterPhone}`}
                      >
                        {issue.reporterPhone}
                      </a>
                    )}
                  </Fact>
                </>
              )}
              {issue.item && <Fact label="Item">{issue.item}</Fact>}
              {issue.location && <Fact label="Where">{issue.location}</Fact>}
              {issue.when && <Fact label="When">{issue.when}</Fact>}
              <Fact label="Reported">{formatDateTime(issue.createdAt, { timeZone: LONDON })}</Fact>
              {issue.orderId && issue.orderCode && (
                <Fact label="Order">
                  <Link
                    className="inline-flex items-center gap-1 underline underline-offset-4"
                    href={`/orders?order=${issue.orderId}` as Route}
                  >
                    <Receipt aria-hidden className="size-3.5" />
                    {issue.orderCode}
                  </Link>
                </Fact>
              )}
              {issue.related && (
                <Fact label="Matched with">
                  <button
                    className="inline-flex items-center gap-1 text-left underline underline-offset-4"
                    type="button"
                    onClick={() => {
                      if (issue.related) {
                        onOpen(issue.related.id);
                      }
                    }}
                  >
                    <LinkIcon aria-hidden className="size-3.5" />
                    {issue.related.reference}: {issue.related.summary}
                  </button>
                </Fact>
              )}
              {issue.details && (
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <dt className="text-xs text-muted">Details</dt>
                  <dd className="text-sm whitespace-pre-line break-words">{issue.details}</dd>
                </div>
              )}
            </dl>

            <section aria-label="Thread" className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">Conversation</h3>
              <Thread issue={issue} />
            </section>

            <Composer issue={issue} organizationId={organizationId} onSaved={changed} />
          </div>
        )}
      </DrawerBody>
    </SideDrawer>
  );
}
