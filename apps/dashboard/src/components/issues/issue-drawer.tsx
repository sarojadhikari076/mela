'use client';

import { Link as LinkIcon, Receipt } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerHeader,
  DrawerHeading,
  Link,
  Skeleton,
} from '@heroui/react';
import {
  attempt,
  issuesControllerAssignees,
  issuesControllerFind,
  issuesControllerList,
} from '@ticketpulse/api-client';
import {
  ITEM_KINDS,
  issueDetailSchema,
  issueListSchema,
  type IssueDetail,
  type IssueSummary,
} from '@ticketpulse/contracts';
import { formatDateTime } from '@ticketpulse/i18n';
import type { Route } from 'next';
import NextLink from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { Fact } from '../../shared/fact';
import { useLiveSignal } from '../../shared/live/live-provider';
import { SideDrawer } from '../../shared/side-drawer';

import {
  ISSUE_KIND_LABELS,
  ISSUE_SOURCE_LABELS,
  ISSUE_STATUS_COLORS,
  ISSUE_STATUS_LABELS,
} from './issue-labels';
import { Composer, Thread } from './issue-thread';
import { Triage } from './issue-triage';

const ISSUE_PARAM = 'issue';
const LONDON = 'Europe/London';

/** Someone on the team a report can be given to. */
type Assignee = { userId: string; name: string };

const LINK_CANDIDATES = 50;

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

export type IssueDrawerProps = {
  organizationId: string;
  issueId: string;
  /** Opens another report, such as the one this is matched with. */
  onOpen: (issueId: string) => void;
  onClose: () => void;
};

export function IssueDrawer({ organizationId, issueId, onOpen, onClose }: IssueDrawerProps) {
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
                    <Link className="break-all" href={`mailto:${issue.reporterEmail}`}>
                      {issue.reporterEmail}
                    </Link>
                    {issue.reporterPhone && (
                      <Link className="block" href={`tel:${issue.reporterPhone}`}>
                        {issue.reporterPhone}
                      </Link>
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
                  <NextLink
                    className="inline-flex items-center gap-1 underline underline-offset-4"
                    href={`/orders?order=${issue.orderId}` as Route}
                  >
                    <Receipt aria-hidden className="size-3.5" />
                    {issue.orderCode}
                  </NextLink>
                </Fact>
              )}
              {issue.related && (
                <Fact label="Matched with">
                  <Button
                    className="-ms-2 text-start whitespace-normal"
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      if (issue.related) {
                        onOpen(issue.related.id);
                      }
                    }}
                  >
                    <LinkIcon aria-hidden className="size-3.5" />
                    {issue.related.reference}: {issue.related.summary}
                  </Button>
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
