import { DomainError } from '#core/errors/domain-error.js';

/**
 * One answer for a booking that doesn't exist, another family's, an enquiry, and one a delegate
 * was removed from (decision 923), so a number learns nothing about bookings it doesn't reach.
 */
export class FamilyBookingNotFoundError extends DomainError {
  readonly code = 'FAMILY_BOOKING_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This number has no such booking';
}

/** No proof, a forged or edited one, or one past its seven days: prove the number again. */
export class FamilySessionNotValidError extends DomainError {
  readonly code = 'FAMILY_SESSION_NOT_VALID';
  readonly status = 401;
  readonly title = 'Prove your number again to open this page';
}

/**
 * A proof older than the sagun ledger accepts (decision 955): the number proves itself again, and
 * the ledger opens. The function's own page still opens with the older proof.
 */
export class FamilyProofNotFreshError extends DomainError {
  readonly code = 'FAMILY_PROOF_NOT_FRESH';
  readonly status = 401;
  readonly title = 'Prove your number again to open the gifts';
}

/** A delegate asking to change who is trusted, which is the host's alone (decision 924). */
export class NotTheHostError extends DomainError {
  readonly code = 'NOT_THE_HOST';
  readonly status = 403;
  readonly title = 'Only the host can change who is trusted with this booking';
}

export class DelegateIsHostError extends DomainError {
  readonly code = 'DELEGATE_IS_HOST';
  readonly status = 409;
  readonly title = 'That is the host’s own number';
}

export class DelegateExistsError extends DomainError {
  readonly code = 'DELEGATE_EXISTS';
  readonly status = 409;
  readonly title = 'Someone with that number is already trusted with this booking';
}

export class DelegateLimitError extends DomainError {
  readonly code = 'DELEGATE_LIMIT';
  readonly status = 422;
  readonly title = 'A booking can trust ten people at most. Remove someone first';
}

/** A delegate that isn't this booking's, or was removed already. */
export class DelegateNotFoundError extends DomainError {
  readonly code = 'DELEGATE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such person trusted with this booking';
}
