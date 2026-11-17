import { DomainError } from '#core/errors/domain-error.js';

/** One answer for a missing booking and another venue's, so an id tells nothing. */
export class BookingNotFoundError extends DomainError {
  readonly code = 'BOOKING_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such booking at this venue';
}

export class AppointmentNotFoundError extends DomainError {
  readonly code = 'APPOINTMENT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'There’s no such appointment on this booking';
}

/** The database refused it: the hall, or one it shares a room with, is taken at that time. */
export class SlotTakenError extends DomainError {
  readonly code = 'SLOT_TAKEN';
  readonly status = 409;
  readonly title = 'That hall is already taken for that shift';
}

/** A hall or shift that isn't this venue's, or no longer in use. */
export class SlotNotFoundError extends DomainError {
  readonly code = 'SLOT_NOT_FOUND';
  readonly status = 422;
  readonly title = 'Choose a hall and shift this venue has';
}

export class SlotInPastError extends DomainError {
  readonly code = 'SLOT_IN_PAST';
  readonly status = 422;
  readonly title = 'That date has already passed';
}

export class SlotIsFreeError extends DomainError {
  readonly code = 'SLOT_IS_FREE';
  readonly status = 409;
  readonly title = 'That slot is free, so hold it rather than wait for it';
}

export class BookingTermsMissingError extends DomainError {
  readonly code = 'BOOKING_TERMS_MISSING';
  readonly status = 409;
  readonly title = 'Save the venue’s booking terms first, so a hold knows how long it lasts';
}

/** A step the booking's state doesn't allow, such as holding a cancelled one. */
export class BookingStatusConflictError extends DomainError {
  readonly code = 'BOOKING_STATUS_CONFLICT';
  readonly status = 409;
  readonly title = 'This booking can’t do that in its current state';
}
