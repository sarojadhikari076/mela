import { DomainError } from './domain-error.js';

/**
 * Decision 1057: a request key names one request. Asked again with the same body it gets the first
 * answer, so a retry acts once; asked with a different body it is refused, never answered with
 * what the first body did.
 */
export class RequestKeyReusedError extends DomainError {
  readonly code = 'REQUEST_KEY_REUSED';
  readonly status = 409;
  readonly title = 'That request was already sent with different details';
}
