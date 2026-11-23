import type { RecordPaymentInput } from '@mela/contracts';

import { DomainError } from '#core/errors/domain-error.js';
import { RequestKeyReusedError } from '#core/errors/request-key-reused-error.js';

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

/**
 * A cancelled booking's money was settled by its terms (decision 707): what was kept, refunded and
 * left unpaid is recorded, so a payment voided afterwards would make the record wrong (729).
 */
export class PaymentAfterCancellationError extends DomainError {
  readonly code = 'PAYMENT_AFTER_CANCELLATION';
  readonly status = 409;
  readonly title =
    'This booking was cancelled and its money settled, so its payments stay as they are';
}

type RecordedPayment = Pick<RecordPaymentInput, 'amountMinor' | 'method' | 'payer'>;

/**
 * A key names one payment (decision 1057): asked again with the same amount, method and payer it is
 * recorded already, and with any other it is refused, never answered with the first payment.
 */
export function assertSamePayment(earlier: RecordedPayment, asked: RecordedPayment): void {
  if (
    earlier.amountMinor !== asked.amountMinor ||
    earlier.method !== asked.method ||
    earlier.payer !== asked.payer
  ) {
    throw new RequestKeyReusedError();
  }
}
