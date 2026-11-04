import { DomainError } from '../../../core/errors/domain-error.js';

/** Also what a wrong token gets, so a link can't be used to learn a reference exists. */
export class IssueNotFoundError extends DomainError {
  readonly code = 'ISSUE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Report not found';
}

export class IssueEditConflictError extends DomainError {
  readonly code = 'ISSUE_EDIT_CONFLICT';
  readonly status = 409;
  readonly title = 'Someone else changed this report. Reopen it to see their change';
}

export class IssueTransitionError extends DomainError {
  readonly code = 'ISSUE_TRANSITION_NOT_ALLOWED';
  readonly status = 409;
  readonly title = 'This report can’t move to that status';
}

/** A closed report takes no more replies (doc 06, "Issue"). */
export class IssueClosedError extends DomainError {
  readonly code = 'ISSUE_CLOSED';
  readonly status = 409;
  readonly title = 'This report is closed, so it can’t take replies';
}

/** Decision 265: published events, and up to 30 days after they end. */
export class IssueReportingClosedError extends DomainError {
  readonly code = 'ISSUE_REPORTING_CLOSED';
  readonly status = 409;
  readonly title = 'This event isn’t taking reports';
}

export class IssueAssigneeError extends DomainError {
  readonly code = 'ISSUE_ASSIGNEE_NOT_ALLOWED';
  readonly status = 422;
  readonly title = 'Only someone who works this event’s reports can be assigned';
}

export class IssueLinkError extends DomainError {
  readonly code = 'ISSUE_LINK_NOT_ALLOWED';
  readonly status = 422;
  readonly title = 'Only a lost report and a found item at the same event can be linked';
}
