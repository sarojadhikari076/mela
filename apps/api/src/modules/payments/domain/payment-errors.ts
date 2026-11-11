import { DomainError } from '#core/errors/domain-error.js';

export class RefundRefusedError extends DomainError {
  readonly code = 'REFUND_REFUSED';
  readonly status = 409;
  readonly title = 'Stripe refused this refund';
}

/**
 * The checkout's payment can still be paid, and the provider can neither hand it back nor cancel
 * it, so starting another could take the buyer's money twice (decisions 436 and 437).
 */
export class PaymentStillOpenError extends DomainError {
  readonly code = 'PAYMENT_STILL_OPEN';
  readonly status = 409;
  readonly title = 'Your payment is already going through';
}

export class PaymentsNotConfiguredError extends DomainError {
  readonly code = 'PAYMENTS_NOT_CONFIGURED';
  readonly status = 503;
  readonly title = "Stripe isn't set up on this server";
}

export class PayoutsNotOfferedError extends DomainError {
  readonly code = 'PAYOUTS_NOT_OFFERED';
  readonly status = 422;
  readonly title = "Stripe doesn't pay out in this organisation's currency";
}

export class PayoutAccountNotFoundError extends DomainError {
  readonly code = 'PAYOUT_ACCOUNT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This organisation has no Stripe account';
}

export class WebhookSignatureInvalidError extends DomainError {
  readonly code = 'WEBHOOK_SIGNATURE_INVALID';
  readonly status = 400;
  readonly title = "The webhook's signature doesn't match";
}
