import { DomainError } from '../../../core/errors/domain-error.js';

/** The dashboard sends the person to Security when it sees this code. */
export class TwoFactorRequiredError extends DomainError {
  readonly code = 'TWO_FACTOR_REQUIRED';
  readonly status = 403;
  readonly title = 'Set up two-step verification to continue';
}
