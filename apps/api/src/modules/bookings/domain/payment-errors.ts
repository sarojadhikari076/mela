import { DomainError } from '#core/errors/domain-error.js';

/** One answer for a missing payment and another booking's, so an id tells nothing. */
export class PaymentNotFoundError extends DomainError {
  readonly code = 'PAYMENT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such payment on this booking';
}

/** Seeing money a payment no longer waits for, or voiding one twice (decision 724). */
export class PaymentStatusConflictError extends DomainError {
  readonly code = 'PAYMENT_STATUS_CONFLICT';
  readonly status = 409;
  readonly title = 'This payment has already been seen or voided';
}

/** The family's link to a receipt, wrong or another receipt's: one answer, so it tells nothing. */
export class ReceiptNotFoundError extends DomainError {
  readonly code = 'RECEIPT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such receipt';
}
