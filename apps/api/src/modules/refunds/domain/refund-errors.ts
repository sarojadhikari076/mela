import { DomainError } from '#core/errors/domain-error.js';

export class OrderNotRefundableError extends DomainError {
  readonly code = 'ORDER_NOT_REFUNDABLE';
  readonly status = 409;
  readonly title = "This order can't be refunded";
}

/**
 * Before an order's tickets exist there is nothing to void or put back on sale, and a refund that
 * went ahead would leave them to be issued afterwards. Seconds, normally; an amount can go now.
 */
export class TicketsNotIssuedError extends DomainError {
  readonly code = 'TICKETS_NOT_ISSUED';
  readonly status = 409;
  readonly title = "This order's tickets are still being issued";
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

export class TicketAlreadyUsedError extends DomainError {
  readonly code = 'TICKET_ALREADY_USED';
  readonly status = 409;
  readonly title = 'A ticket on this order has already been used at the door';
}

/** A refund sent by hand that is already done, or isn't one (decision 465). */
export class RefundNotWaitingError extends DomainError {
  readonly code = 'REFUND_NOT_WAITING';
  readonly status = 409;
  readonly title = 'That refund is not waiting to be sent';
}
