import { DomainError } from '../../../core/errors/domain-error.js';

export class EventActionNotAllowedError extends DomainError {
  readonly code = 'EVENT_ACTION_NOT_ALLOWED';
  readonly status = 409;
  readonly title = "This event can't do that right now";
}

export class EventStartInPastError extends DomainError {
  readonly code = 'EVENT_START_IN_PAST';
  readonly status = 422;
  readonly title = 'Choose a start date in the future';
}

export class EventNotReadyError extends DomainError {
  readonly code = 'EVENT_NOT_READY';
  readonly status = 409;
  readonly title = 'Finish the checklist before publishing';
}

export class EventPublishTimeInvalidError extends DomainError {
  readonly code = 'EVENT_PUBLISH_TIME_INVALID';
  readonly status = 422;
  readonly title = 'Choose a time in the future, before the event ends';
}
