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

/** Protected work asks for the authenticator app, which this account hasn't set up yet. */
export class TwoFactorRequiredError extends DomainError {
  readonly code = 'TWO_FACTOR_REQUIRED';
  readonly status = 403;
  readonly title = 'Set up two-step verification to continue';
}

/** Protected work asks this session, signed in by a code, for the authenticator app's code. */
export class TwoStepNeededError extends DomainError {
  readonly code = 'TWO_STEP_NEEDED';
  readonly status = 403;
  readonly title = 'Enter the code from your authenticator app to continue';
}
