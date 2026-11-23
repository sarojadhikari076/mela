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

/**
 * An account made by a code, with no password and no Google or Apple, at a team role (decision
 * 1058). `meta.canSetPassword` says whether the page can offer a password here.
 */
export class SignInMethodNeededError extends DomainError {
  readonly code = 'SIGN_IN_METHOD_NEEDED';
  readonly status = 403;
  readonly title = 'Set a password, or connect Google or Apple, to continue';
}

/** A first password is set once; after that it is changed with the current one. */
export class PasswordAlreadySetError extends DomainError {
  readonly code = 'PASSWORD_ALREADY_SET';
  readonly status = 409;
  readonly title = 'This account already has a password. Change it from Security';
}

/** An account made by a mobile has no address a password could sign in with. */
export class EmailAddressNeededError extends DomainError {
  readonly code = 'EMAIL_ADDRESS_NEEDED';
  readonly status = 409;
  readonly title =
    'This account was made with a mobile number, so it has no email to sign in with. Make your business account with your email address';
}

/** The dashboard sends the person to Security when it sees this code. */
export class TwoFactorRequiredError extends DomainError {
  readonly code = 'TWO_FACTOR_REQUIRED';
  readonly status = 403;
  readonly title = 'Set up two-step verification to continue';
}
