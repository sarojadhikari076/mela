import { DomainError } from '../../../core/errors/domain-error.js';

export class OrderNotRefundableError extends DomainError {
  readonly code = 'ORDER_NOT_REFUNDABLE';
  readonly status = 409;
  readonly title = "This order can't be refunded";
}

export class RefundSelectionInvalidError extends DomainError {
  readonly code = 'REFUND_SELECTION_INVALID';
  readonly status = 422;
  readonly title = "That can't be refunded";
}

export class OrderNotCancellableError extends DomainError {
  readonly code = 'ORDER_NOT_CANCELLABLE';
  readonly status = 409;
  readonly title = "This order can't be cancelled";
}
