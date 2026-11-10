import type { ISSUE_PRIORITIES, IssueStatus, UpdateIssue } from '@mela/contracts';

import { IssueTransitionError } from '../domain/issue-errors.js';
import { canMoveTo, statusLine } from '../domain/issue-rules.js';
import type { IssueChange, IssueRecord, NewMessage } from '../infrastructure/issues.repository.js';

const PRIORITY_NAMES: Record<(typeof ISSUE_PRIORITIES)[number], string> = {
  NORMAL: 'normal',
  URGENT: 'urgent',
};

/** Who is acting, as the timeline names them. */
export type Actor = { userId: string; name: string };

type Named = { userId: string; name: string };

type TriageArgs = {
  issue: Pick<
    IssueRecord,
    'status' | 'priority' | 'source' | 'assigneeId' | 'relatedIssueId' | 'related'
  >;
  input: UpdateIssue;
  actor: Actor;
  /** Who it is being given to, already checked as able to take it; null to unassign. */
  assignee: Named | null;
  /** What it is being linked to, already checked as linkable; null to unlink. */
  related: { id: string; reference: string } | null;
  now: Date;
};

/** What an edit changes, the timeline lines that say so, and what the reporter is told. */
export type Triage = {
  change: IssueChange;
  link: string | null | undefined;
  messages: NewMessage[];
  reporterUpdate: 'RESOLVED' | 'CLOSED' | null;
};

/** A line the system writes on the timeline, in the actor's name. */
export function systemLine(actor: Actor, body: string, isInternal: boolean): NewMessage {
  return { authorType: 'SYSTEM', authorId: actor.userId, authorName: actor.name, body, isInternal };
}

/** Checked before anything else is looked up, so a refused move is the answer it always was. */
export function assertMove(from: IssueStatus, to: IssueStatus | undefined): void {
  if (to !== undefined && to !== from && !canMoveTo(from, to)) {
    throw new IssueTransitionError();
  }
}

const changed = <Value>(wanted: Value | undefined, current: Value): wanted is Value =>
  wanted !== undefined && wanted !== current;

/**
 * Works an edit out before anything is written: each field that really changed, and one timeline
 * line for each. Nothing here reads or writes, so the service can look up the assignee and the
 * link first and write it all in one transaction after.
 */
export function planTriage(args: TriageArgs): Triage {
  const { issue, input, actor } = args;
  const plan: Triage = { change: {}, link: undefined, messages: [], reporterUpdate: null };

  if (changed(input.status, issue.status)) {
    moveStatus(plan, args, input.status);
  }

  if (changed(input.priority, issue.priority)) {
    plan.change.priority = input.priority;
    plan.messages.push(
      systemLine(
        actor,
        `${actor.name} set the priority to ${PRIORITY_NAMES[input.priority]}`,
        true,
      ),
    );
  }

  if (changed(input.assigneeId, issue.assigneeId)) {
    plan.change.assigneeId = args.assignee?.userId ?? null;
    plan.change.assigneeName = args.assignee?.name ?? '';
    plan.messages.push(systemLine(actor, assignmentLine(actor, args.assignee), true));
  }

  if (changed(input.relatedIssueId, issue.relatedIssueId)) {
    relink(plan, args);
  }

  return plan;
}

function moveStatus(plan: Triage, { issue, actor, now }: TriageArgs, status: IssueStatus): void {
  const isDone = status === 'RESOLVED' || status === 'CLOSED';

  plan.change.status = status;
  plan.change.resolvedAt = status === 'RESOLVED' ? now : null;
  // Resolved or closed means nobody owes a reply any more.
  if (isDone) {
    plan.change.needsReply = false;
  }

  plan.messages.push(systemLine(actor, statusLine(status, actor.name), false));

  if (issue.source !== 'STAFF' && isDone) {
    plan.reporterUpdate = status;
  }
}

function relink(plan: Triage, { issue, actor, related }: TriageArgs): void {
  plan.link = related?.id ?? null;
  plan.messages.push(
    systemLine(
      actor,
      related
        ? `${actor.name} linked this to ${related.reference}`
        : `${actor.name} removed the link to ${issue.related?.reference ?? 'another report'}`,
      true,
    ),
  );
}

function assignmentLine(actor: Actor, assignee: Named | null): string {
  if (!assignee) {
    return `${actor.name} unassigned this`;
  }

  return assignee.userId === actor.userId
    ? `${actor.name} took this`
    : `${actor.name} gave this to ${assignee.name}`;
}
