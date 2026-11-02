import { DomainError } from '../../../core/errors/domain-error.js';

/** Also the answer to a wrong token, so a stranger can't learn an order code is real. */
export class OrderNotFoundError extends DomainError {
  readonly code = 'ORDER_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Order not found';
}

export class TicketNotSendableError extends DomainError {
  readonly code = 'TICKET_NOT_SENDABLE';
  readonly status = 409;
  readonly title = 'This ticket can’t be sent';
}

export class LookupCodeNotValidError extends DomainError {
  readonly code = 'LOOKUP_CODE_NOT_VALID';
  readonly status = 422;
  readonly title = 'That code didn’t work. Check it, or ask for a new one.';
}
