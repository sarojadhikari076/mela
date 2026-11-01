import { DomainError } from '../../../core/errors/domain-error.js';

export class EventActionNotAllowedError extends DomainError {
  readonly code = 'EVENT_ACTION_NOT_ALLOWED';
  readonly status = 409;
  readonly title = "This event can't do that right now";
}

export class EventNotReadyError extends DomainError {
  readonly code = 'EVENT_NOT_READY';
  readonly status = 409;
  readonly title = 'Finish the checklist before publishing';
}
