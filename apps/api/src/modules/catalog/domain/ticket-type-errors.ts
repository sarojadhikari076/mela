import { DomainError } from '../../../core/errors/domain-error.js';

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
