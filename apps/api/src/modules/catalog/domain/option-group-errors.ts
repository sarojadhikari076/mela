import { DomainError } from '../../../core/errors/domain-error.js';

export class OptionGroupNotFoundError extends DomainError {
  readonly code = 'OPTION_GROUP_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Option not found';
}

export class OptionGroupEditConflictError extends DomainError {
  readonly code = 'OPTION_GROUP_EDIT_CONFLICT';
  readonly status = 409;
  readonly title = 'This option has changed since you opened it';
}

export class TooManyOptionGroupsError extends DomainError {
  readonly code = 'TOO_MANY_OPTION_GROUPS';
  readonly status = 422;
  readonly title = 'This event has as many options as it can hold';
}

export class OptionGroupNotInEventError extends DomainError {
  readonly code = 'OPTION_GROUP_NOT_IN_EVENT';
  readonly status = 422;
  readonly title = 'That option isn’t part of this event';
}

export class OptionChoiceNotInGroupError extends DomainError {
  readonly code = 'OPTION_CHOICE_NOT_IN_GROUP';
  readonly status = 422;
  readonly title = 'That choice isn’t part of this option';
}
