import { DomainError } from '../../../core/errors/domain-error.js';

export class OrderNotFoundError extends DomainError {
  readonly code = 'ORDER_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Order not found';
}
