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

// ---- The quote (P1e) ------------------------------------------------------------------------

/** One answer for a quote that doesn't exist and a link that doesn't match it. */
export class QuoteNotFoundError extends DomainError {
  readonly code = 'QUOTE_NOT_FOUND';
  readonly status = 404;
  readonly title = 'This quote link doesn’t work. Ask the venue to send it again';
}

export class QuoteItemNotFoundError extends DomainError {
  readonly code = 'QUOTE_ITEM_NOT_FOUND';
  readonly status = 422;
  readonly title = 'Choose a package and add-ons from this venue’s price card';
}

export class QuoteAlreadyAcceptedError extends DomainError {
  readonly code = 'QUOTE_ALREADY_ACCEPTED';
  readonly status = 409;
  readonly title = 'The family has accepted a quote, which stands as it is';
}

/**
 * Money is already on this booking in the currency it was agreed in, and the venue now prices in
 * another (decision 1079): a new quote can't be put against payments in a different currency.
 */
export class BookingCurrencyChangedError extends DomainError {
  readonly code = 'BOOKING_CURRENCY_CHANGED';
  readonly status = 409;
  readonly title =
    'This booking’s money is in the currency it was agreed in, not the venue’s new one';
}

/** Replaced by a newer quote, already accepted, or the booking isn't held any more. */
export class QuoteNotOpenError extends DomainError {
  readonly code = 'QUOTE_NOT_OPEN';
  readonly status = 409;
  readonly title = 'This quote can’t be accepted any more';
}

export class QuoteNotTextedError extends DomainError {
  readonly code = 'QUOTE_NOT_TEXTED';
  readonly status = 422;
  readonly title = 'The text didn’t go. Share the link another way';
}

export class QuoteNoPhoneError extends DomainError {
  readonly code = 'QUOTE_NO_PHONE';
  readonly status = 409;
  readonly title = 'The venue has no mobile number for you yet. Ask them to add it';
}

export class QuoteCodeLimitError extends DomainError {
  readonly code = 'QUOTE_CODE_LIMIT';
  readonly status = 429;
  readonly title = 'Too many codes. Wait a minute, or ask the venue';
}

export class QuoteCodeNotValidError extends DomainError {
  readonly code = 'QUOTE_CODE_NOT_VALID';
  readonly status = 422;
  readonly title = 'That code isn’t right, or it has expired. Ask for a new one';
}

/** The card has a saait price and the day's BS year has no saait list yet (decision 699). */
export class SaaitDatesUnknownError extends DomainError {
  readonly code = 'SAAIT_DATES_UNKNOWN';
  readonly status = 422;
  readonly title = 'Saait dates for that year aren’t entered yet, so its saait price can’t be told';
}

// ---- Changes after agreement (P1g) -------------------------------------------------------------

export class QuoteNotAgreedError extends DomainError {
  readonly code = 'QUOTE_NOT_AGREED';
  readonly status = 409;
  readonly title = 'The family hasn’t agreed a quote yet, so hold or quote it instead';
}

export class GuaranteeDueError extends DomainError {
  readonly code = 'GUARANTEE_DUE';
  readonly status = 409;
  readonly title = 'The final plate count was due by the terms, so it stands';
}

export class HoldLapsedError extends DomainError {
  readonly code = 'HOLD_LAPSED';
  readonly status = 409;
  readonly title = 'The hold has lapsed. Hold the slot again first';
}

export class PaymentsWaitingError extends DomainError {
  readonly code = 'PAYMENTS_WAITING';
  readonly status = 409;
  readonly title = 'A payment is recorded but not seen yet. See it arrive, or void it, then cancel';
}

/** An enquiry with no date, or a booking that ended, has no function to work from. */
export class NoFunctionSheetError extends DomainError {
  readonly code = 'NO_FUNCTION_SHEET';
  readonly status = 409;
  readonly title = 'Only a held or confirmed booking has a function sheet';
}
