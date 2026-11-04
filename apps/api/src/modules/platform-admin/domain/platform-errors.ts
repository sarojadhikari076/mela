import { DomainError } from '../../../core/errors/domain-error.js';

export class PlatformTargetNotFoundError extends DomainError {
  readonly code = 'PLATFORM_TARGET_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Nothing on TicketPulse matches that';
}

/** Staff can't lock themselves out, which also means TicketPulse always keeps an admin. */
export class CannotChangeOwnAccessError extends DomainError {
  readonly code = 'CANNOT_CHANGE_OWN_ACCESS';
  readonly status = 409;
  readonly title = 'Ask another admin to change your own access';
}

export class QueueNotFoundError extends DomainError {
  readonly code = 'QUEUE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'No background queue has that name';
}
