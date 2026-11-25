import { DomainError } from '../errors/domain-error.js';

/**
 * One answer for a function that doesn't exist, another family's, and one a co-host was removed
 * from (ADR 0013), so a number learns nothing about functions it doesn't reach.
 */
export class OccasionNotFoundError extends DomainError {
  readonly code = 'OCCASION_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This number has no such function';
}

/** A co-host asking for what the host didn't give them. */
export class OccasionNotAllowedError extends DomainError {
  readonly code = 'OCCASION_NOT_ALLOWED';
  readonly status = 403;
  readonly title = 'The host hasn’t given you this part of the function';
}
