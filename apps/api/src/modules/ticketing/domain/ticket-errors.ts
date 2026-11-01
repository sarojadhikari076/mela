import { DomainError } from '../../../core/errors/domain-error.js';

/** Also the answer to a wrong token, so a stranger can't learn an order code is real. */
export class OrderNotFoundError extends DomainError {
  readonly code = 'ORDER_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Order not found';
}
