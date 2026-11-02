import { DomainError } from '../../../core/errors/domain-error.js';

export class PromoCodeNotFoundError extends DomainError {
  readonly code = 'PROMO_CODE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Promo code not found';
}

/** One answer for every reason, so a buyer guessing codes learns nothing about which exist. */
export class PromoCodeNotValidError extends DomainError {
  readonly code = 'PROMO_CODE_NOT_VALID';
  readonly status = 422;
  readonly title = 'That code isn’t valid for this order';
}

export class PromoCodeTakenError extends DomainError {
  readonly code = 'PROMO_CODE_TAKEN';
  readonly status = 409;
  readonly title = 'This event already has that code';
}

export class PromoCodeEditConflictError extends DomainError {
  readonly code = 'PROMO_CODE_EDIT_CONFLICT';
  readonly status = 409;
  readonly title = 'This code has changed since you opened it';
}

export class PromoCodeLockedError extends DomainError {
  readonly code = 'PROMO_CODE_LOCKED';
  readonly status = 409;
  readonly title = 'This code has been used, so its name and discount can’t change';
}

export class PromoCodeInUseError extends DomainError {
  readonly code = 'PROMO_CODE_IN_USE';
  readonly status = 409;
  readonly title = 'This code has been used, so pause it instead';
}

export class PromoLimitTooLowError extends DomainError {
  readonly code = 'PROMO_LIMIT_TOO_LOW';
  readonly status = 409;
  readonly title = 'That limit is below how many times it’s been used';
}

export class PromoTicketNotInEventError extends DomainError {
  readonly code = 'PROMO_TICKET_NOT_IN_EVENT';
  readonly status = 422;
  readonly title = 'Choose tickets from this event';
}

export class PromoBatchNotFoundError extends DomainError {
  readonly code = 'PROMO_BATCH_NOT_FOUND';
  readonly status = 404;
  readonly title = 'That batch has no codes';
}

export class PromoBatchTooLargeError extends DomainError {
  readonly code = 'PROMO_BATCH_TOO_LARGE';
  readonly status = 409;
  readonly title = 'This event has reached its limit of promo codes';
}
