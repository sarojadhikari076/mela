import { DomainError } from '#core/errors/domain-error.js';

/** No invoice for that order, or no proof the order is the caller's: the same answer for both. */
export class InvoiceNotFoundError extends DomainError {
  readonly code = 'INVOICE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'That order has no invoice';
}
