import { DomainError } from '#core/errors/domain-error.js';

/** Also the answer to a wrong token, so a stranger can't learn that a checkout exists. */
export class CheckoutNotFoundError extends DomainError {
  readonly code = 'CHECKOUT_NOT_FOUND';
  readonly status = 404;
  readonly title = 'Checkout not found';
}

/**
 * Doc 07: capacity must not be hoardable. Counting open checkouts rather than hold rows is the
 * same thing from a buyer's side and one query, and it heals itself: a lapsed checkout stops
 * counting without anything having to remember to decrement it.
 */
export class TooManyCheckoutsError extends DomainError {
  readonly code = 'TOO_MANY_CHECKOUTS';
  readonly status = 429;
  readonly title = 'You already have tickets held';

  constructor() {
    super('Finish or leave one of your other checkouts, then try again.');
  }
}

/**
 * The bot check did not pass, or no answer came with the checkout while one was required. 403
 * rather than 422, because nothing is wrong with what the buyer asked for — they have not been
 * let in. The storefront resets its widget on this, since a Turnstile token is single-use.
 */
export class BotCheckFailedError extends DomainError {
  readonly code = 'BOT_CHECK_FAILED';
  readonly status = 403;
  readonly title = 'Finish the check first';
}

export class CheckoutClosedError extends DomainError {
  readonly code = 'CHECKOUT_CLOSED';
  readonly status = 409;
  readonly title = 'This checkout has ended';
}

export class DetailsMissingError extends DomainError {
  readonly code = 'DETAILS_MISSING';
  readonly status = 422;
  readonly title = 'Add your details first';
}

/** The organiser's Stripe account can't take payments right now. Nobody is charged. */
export class PaymentsUnavailableError extends DomainError {
  readonly code = 'PAYMENTS_UNAVAILABLE';
  readonly status = 409;
  readonly title = "This organiser can't take payments right now";
}

/** Stripe has the money moving, so the price it was started with has to stand. */
export class PaymentInProgressError extends DomainError {
  readonly code = 'PAYMENT_IN_PROGRESS';
  readonly status = 409;
  readonly title = 'Your payment is already going through';
}

/** The price changed in another tab while this one asked Stripe, so that payment was cancelled. */
export class CheckoutChangedError extends DomainError {
  readonly code = 'CHECKOUT_CHANGED';
  readonly status = 409;
  readonly title = 'Your basket changed';

  constructor() {
    super("The total changed in another tab. You haven't been charged. Check it and pay again.");
  }
}

export class AgeNotConfirmedError extends DomainError {
  readonly code = 'AGE_NOT_CONFIRMED';
  readonly status = 422;
  readonly title = 'Confirm you meet the age limit';
}

/** The form can't produce this, so it's a tampered or stale request. */
export class AttendeeNotValidError extends DomainError {
  readonly code = 'ATTENDEE_NOT_VALID';
  readonly status = 422;
  readonly title = 'One of these attendees doesn’t match your tickets';
}
