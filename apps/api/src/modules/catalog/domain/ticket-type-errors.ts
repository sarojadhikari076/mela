import { DomainError } from '#core/errors/domain-error.js';

export class TicketTypeNotFoundError extends DomainError {
  readonly code = 'TICKET_TYPE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Ticket type not found';
}

export class TicketTypeEditConflictError extends DomainError {
  readonly code = 'TICKET_TYPE_EDIT_CONFLICT';
  readonly status = 409;
  readonly title = 'This ticket type has changed since you opened it';
}

export class CategoryNotFoundError extends DomainError {
  readonly code = 'CATEGORY_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Category not found';
}

export class CategoryEditConflictError extends DomainError {
  readonly code = 'CATEGORY_EDIT_CONFLICT';
  readonly status = 409;
  readonly title = 'This category has changed since you opened it';
}

export class CategoryNotEmptyError extends DomainError {
  readonly code = 'CATEGORY_NOT_EMPTY';
  readonly status = 409;
  readonly title = 'Move this category’s tickets somewhere else first';
}

export class TooManyCategoriesError extends DomainError {
  readonly code = 'TOO_MANY_CATEGORIES';
  readonly status = 422;
  readonly title = 'This event has as many categories as it can hold';
}

export class CategoryNotInEventError extends DomainError {
  readonly code = 'CATEGORY_NOT_IN_EVENT';
  readonly status = 422;
  readonly title = 'That category isn’t part of this event';
}

export class InvalidReleaseError extends DomainError {
  readonly code = 'INVALID_RELEASE';
  readonly status = 422;
  readonly title = 'A ticket can only follow another ticket in this event, without a loop';
}

export class InvalidAddOnParentError extends DomainError {
  readonly code = 'INVALID_ADD_ON_PARENT';
  readonly status = 422;
  readonly title = 'An add-on can only attach to a ticket sold on its own in this event';
}

/**
 * A ticket that has been sold or set aside draws on the pools those places were counted in. A new limit would start counting from nothing, and set-aside places would stay on the
 * old pools where no sale could reach them, so which pools it draws on stays as it is. Its
 * capacity can still change.
 */
export class TicketPoolsLockedError extends DomainError {
  readonly code = 'TICKET_POOLS_LOCKED';
  readonly status = 409;
  readonly title = 'This ticket has sales, so the stock it draws on can’t change';
}
