import { DomainError } from '#core/errors/domain-error.js';

/** No session of yours has that id: someone else's answers the same as one that never was. */
export class SessionNotFoundError extends DomainError {
  readonly code = 'SESSION_NOT_FOUND';
  readonly status = 404;
  readonly title = 'That device isn’t signed in';
}

/** The session the request came from, which Sign out ends (decision 843). */
export class CurrentSessionError extends DomainError {
  readonly code = 'CURRENT_SESSION';
  readonly status = 409;
  readonly title = 'This is the device you’re using. Sign out to end it';
}

/** The dashboard sends the person to Security when it sees this code. */
export class TwoFactorRequiredError extends DomainError {
  readonly code = 'TWO_FACTOR_REQUIRED';
  readonly status = 403;
  readonly title = 'Set up two-step verification to continue';
}
