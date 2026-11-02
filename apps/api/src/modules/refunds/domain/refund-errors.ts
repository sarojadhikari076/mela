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

export class EventNotCancelledError extends DomainError {
  readonly code = 'EVENT_NOT_CANCELLED';
  readonly status = 409;
  readonly title = 'Only a cancelled event can be refunded in one go';
}

export class RefundRunNotRetryableError extends DomainError {
  readonly code = 'REFUND_RUN_NOT_RETRYABLE';
  readonly status = 409;
  readonly title = 'There is nothing to retry yet';
}
