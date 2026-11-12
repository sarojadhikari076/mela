import { DomainError } from '../errors/domain-error.js';

/**
 * Only mobiles in the countries Mela texts (decision 454), so nobody can make Mela pay for a
 * landline, a premium number or a country it can't price. Checkout and the lookups both refuse it.
 */
export class PhoneNotTextableError extends DomainError {
  readonly code = 'PHONE_NOT_TEXTABLE';
  readonly status = 422;
  readonly title = "We can't text this number";
}

/**
 * No code can go now: Mela's daily ceiling was reached, or no gateway here texts the number's
 * country. The buyer can still use email.
 */
export class SmsUnavailableError extends DomainError {
  readonly code = 'SMS_UNAVAILABLE';
  readonly status = 503;
  readonly title = "We can't send a code right now";
}
