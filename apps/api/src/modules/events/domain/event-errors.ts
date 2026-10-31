import { DomainError } from '../../../core/errors/domain-error.js';

export class EventNotFoundError extends DomainError {
  readonly code = 'EVENT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Event not found';
}

export class EventEditConflictError extends DomainError {
  readonly code = 'EVENT_EDIT_CONFLICT';
  readonly status = 409;
  readonly title = 'This event has changed since you opened it';
}
