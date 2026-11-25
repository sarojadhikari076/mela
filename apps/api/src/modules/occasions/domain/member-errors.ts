import { DomainError } from '#core/errors/domain-error.js';

/** The number is already on this function, as its host or a co-host. */
export class MemberExistsError extends DomainError {
  readonly code = 'MEMBER_EXISTS';
  readonly status = 409;
  readonly title = 'That number is already on this function';
}

export class MemberLimitError extends DomainError {
  readonly code = 'MEMBER_LIMIT';
  readonly status = 422;
  readonly title = 'A function can have ten co-hosts at most. Remove someone first';
}

/**
 * More co-hosts in a day than a family adds (decision 1109): each one's number may be texted a
 * code, so a host can't make Mela text a list of strangers.
 */
export class MemberDailyLimitError extends DomainError {
  readonly code = 'MEMBER_DAILY_LIMIT';
  readonly status = 429;
  readonly title = 'You’ve added enough people for today. Try again tomorrow';
}

/** A co-host that isn't this function's, or was removed already. */
export class MemberNotFoundError extends DomainError {
  readonly code = 'MEMBER_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such person on this function';
}

/** The host is the function's own: never removed, never given fewer permissions. */
export class HostStaysError extends DomainError {
  readonly code = 'HOST_STAYS';
  readonly status = 409;
  readonly title = 'The host stays on their own function';
}

/** A palace booking's function (decision 1113): who opens it is managed on its family page. */
export class MembersOnFamilyPageError extends DomainError {
  readonly code = 'MEMBERS_ON_FAMILY_PAGE';
  readonly status = 409;
  readonly title = 'A palace function’s people are managed on its family page';
}
