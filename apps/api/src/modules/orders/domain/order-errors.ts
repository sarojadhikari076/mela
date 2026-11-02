import { DomainError } from '../../../core/errors/domain-error.js';

export class OrderVersionConflictError extends DomainError {
  readonly code = 'ORDER_VERSION_CONFLICT';
  readonly status = 412;
  readonly title = 'Someone else changed this order';
}

export class OrderHasNoTicketsError extends DomainError {
  readonly code = 'ORDER_HAS_NO_TICKETS';
  readonly status = 409;
  readonly title = 'This order has no tickets to send';
}

export class OrderNotFoundError extends DomainError {
  readonly code = 'ORDER_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Order not found';
}
