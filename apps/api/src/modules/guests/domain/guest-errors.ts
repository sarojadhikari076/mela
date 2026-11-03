import { DomainError } from '../../../core/errors/domain-error.js';

export class GuestNotFoundError extends DomainError {
  readonly code = 'GUEST_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Guest not found';
}

export class GuestAlreadyListedError extends DomainError {
  readonly code = 'GUEST_ALREADY_LISTED';
  readonly status = 409;
  readonly title = 'This guest is already on the list';
}

export class GuestEditConflictError extends DomainError {
  readonly code = 'GUEST_EDIT_CONFLICT';
  readonly status = 409;
  readonly title = 'Someone else changed this guest. Reopen it to see their change';
}

export class GuestRevokedError extends DomainError {
  readonly code = 'GUEST_REVOKED';
  readonly status = 409;
  readonly title = 'This guest has already been taken off the list';
}

export class GuestAlreadyAdmittedError extends DomainError {
  readonly code = 'GUEST_ALREADY_ADMITTED';
  readonly status = 409;
  readonly title = 'This guest has already been let in, so their tickets stay';
}

/** Guests are added while an event can still be attended. */
export class GuestListClosedError extends DomainError {
  readonly code = 'GUEST_LIST_CLOSED';
  readonly status = 409;
  readonly title = 'Guests can’t be added to this event';
}

export class GuestTicketNotAllowedError extends DomainError {
  readonly code = 'GUEST_TICKET_NOT_ALLOWED';
  readonly status = 422;
  readonly title = 'Choose an entry ticket that isn’t archived';
}

export class GuestImportInvalidError extends DomainError {
  readonly code = 'GUEST_IMPORT_INVALID';
  readonly status = 422;
  readonly title = 'This file can’t be imported';
}
