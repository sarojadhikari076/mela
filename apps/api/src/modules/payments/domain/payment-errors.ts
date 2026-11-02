import { DomainError } from '../../../core/errors/domain-error.js';

export class RefundRefusedError extends DomainError {
  readonly code = 'REFUND_REFUSED';
  readonly status = 409;
  readonly title = 'Stripe refused this refund';
}

export class PaymentsNotConfiguredError extends DomainError {
  readonly code = 'PAYMENTS_NOT_CONFIGURED';
  readonly status = 503;
  readonly title = "Stripe isn't set up on this server";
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
