import {
  ISSUE_REPORTING_DAYS_AFTER,
  ISSUE_STATUS_LABELS,
  ITEM_KINDS,
  URGENT_KINDS,
  type IssueKind,
  type IssuePriority,
  type IssueStatus,
} from '@ticketpulse/contracts';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Doc 06, "Issue". Reopening is the only way back from the end states. */
const NEXT: Record<IssueStatus, readonly IssueStatus[]> = {
  OPEN: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
  IN_PROGRESS: ['OPEN', 'RESOLVED', 'CLOSED'],
  RESOLVED: ['OPEN'],
  CLOSED: ['OPEN'],
};

export function canMoveTo(from: IssueStatus, to: IssueStatus): boolean {
  return NEXT[from].includes(to);
}

export function startingPriority(kind: IssueKind): IssuePriority {
  return URGENT_KINDS.includes(kind) ? 'URGENT' : 'NORMAL';
}

/** A reporter can always add to a report, except one the team has closed. */
export function reporterCanReply(status: IssueStatus): boolean {
  return status !== 'CLOSED';
}

/** A reporter writing again reopens a resolved report, so the team sees it. */
export function statusAfterReporterReply(status: IssueStatus): IssueStatus {
  return status === 'RESOLVED' ? 'OPEN' : status;
}

/** The team's first public reply means someone is on it. */
export function statusAfterTeamReply(status: IssueStatus): IssueStatus {
  return status === 'OPEN' ? 'IN_PROGRESS' : status;
}

type IsTakingReportsArgs = { status: string; endsAt: string | Date };

/** Decision 265: a draft takes no reports, and a past event stops after 30 days. */
export function isTakingReports(event: IsTakingReportsArgs, now: Date): boolean {
  const ended = new Date(event.endsAt).getTime();

  return (
    ['PUBLISHED', 'CANCELLED'].includes(event.status) &&
    now.getTime() <= ended + ISSUE_REPORTING_DAYS_AFTER * DAY_MS
  );
}

/** Only a lost report and a found item can be matched, each the other's kind. */
export function canLink(first: IssueKind, second: IssueKind): boolean {
  return first !== second && ITEM_KINDS.includes(first) && ITEM_KINDS.includes(second);
}

/** The line both sides see in the thread when the status changes. */
export function statusLine(to: IssueStatus, by: string): string {
  return to === 'OPEN'
    ? `${by} reopened this`
    : `${by} marked this ${ISSUE_STATUS_LABELS[to].toLowerCase()}`;
}
