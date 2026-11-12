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

/** Neither an email nor a proved number the organiser lets tickets go to (decision 448). */
export class ContactRequiredError extends DomainError {
  readonly code = 'CONTACT_REQUIRED';
  readonly status = 422;
  readonly title = 'Add where your tickets should go';
}

/** A paid channel this checkout's event doesn't send tickets by. */
export class PhoneChannelNotOfferedError extends DomainError {
  readonly code = 'PHONE_CHANNEL_NOT_OFFERED';
  readonly status = 422;
  readonly title = "This event doesn't send tickets that way";
}

/** Only Nepali mobiles are texted, so nobody can make Mela pay for another number. */
export class PhoneNotNepaliError extends DomainError {
  readonly code = 'PHONE_NOT_NEPALI';
  readonly status = 422;
  readonly title = 'Enter a Nepali mobile number';
}

/**
 * Too many codes: three a checkout, a minute apart, and five an hour a number. Every limit gives
 * the same answer, so a guess learns nothing about which one it met.
 */
export class PhoneCodeLimitError extends DomainError {
  readonly code = 'PHONE_CODE_LIMIT';
  readonly status = 429;
  readonly title = 'Wait a moment before asking for another code';
}

/** Mela's daily ceiling on codes was reached. The buyer can still use email. */
export class SmsUnavailableError extends DomainError {
  readonly code = 'SMS_UNAVAILABLE';
  readonly status = 503;
  readonly title = "We can't send a code right now";
}

/** The gateway refused the number, so it can't be texted at all. */
export class PhoneUnreachableError extends DomainError {
  readonly code = 'PHONE_UNREACHABLE';
  readonly status = 422;
  readonly title = "We couldn't text that number";
}

/** Wrong, expired, used, or out of attempts: every failure is the same answer. */
export class PhoneCodeNotValidError extends DomainError {
  readonly code = 'PHONE_CODE_NOT_VALID';
  readonly status = 422;
  readonly title = "That code didn't work";
}
