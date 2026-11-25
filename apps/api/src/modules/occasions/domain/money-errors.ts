import { DomainError } from '#core/errors/domain-error.js';

export class OccasionVendorNotFoundError extends DomainError {
  readonly code = 'OCCASION_VENDOR_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This function has no such vendor';
}

export class OccasionVendorLimitError extends DomainError {
  readonly code = 'OCCASION_VENDOR_LIMIT';
  readonly status = 422;
  readonly title = 'A function can list forty vendors';
}

export class VendorPaymentNotFoundError extends DomainError {
  readonly code = 'VENDOR_PAYMENT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This vendor has no such payment';
}

export class VendorPaymentLimitError extends DomainError {
  readonly code = 'VENDOR_PAYMENT_LIMIT';
  readonly status = 422;
  readonly title = 'A vendor can have thirty payments recorded';
}
