import type { ProblemCode } from '@mela/contracts';
import { useTranslations } from 'use-intl';

import type { Refusal } from './checkout-api';

/** The refusals checkout has words of its own for, in both languages (doc 08's codes). */
const KNOWN = [
  'CHECKOUT_NOT_FOUND',
  'TOO_MANY_CHECKOUTS',
  'BOT_CHECK_FAILED',
  'CHECKOUT_CLOSED',
  'DETAILS_MISSING',
  'PAYMENTS_UNAVAILABLE',
  'PAYMENT_IN_PROGRESS',
  'PAYMENT_STILL_OPEN',
  'CHECKOUT_CHANGED',
  'AGE_NOT_CONFIRMED',
  'ATTENDEE_NOT_VALID',
  'TICKETS_UNAVAILABLE',
  'BASKET_INVALID',
  'INSUFFICIENT_CAPACITY',
  'PROMO_CODE_NOT_VALID',
  'PROMO_CODE_NOT_FOUND',
  'TOO_MANY_REQUESTS',
  'CONTACT_REQUIRED',
  'PHONE_CHANNEL_NOT_OFFERED',
  'PHONE_NOT_TEXTABLE',
  'PHONE_CODE_LIMIT',
  'PHONE_CODE_NOT_VALID',
  'PHONE_UNREACHABLE',
  'SMS_UNAVAILABLE',
] as const satisfies readonly ProblemCode[];

/**
 * A refusal in the buyer's words: no answer, or the server failing, says so and that nothing was
 * charged; a code checkout knows has its own sentence in English and Nepali; anything else is the
 * API's own detail, which is English.
 */
export function useRefusalWords(): (refusal: Refusal) => string {
  const t = useTranslations('problems');
  const words = useTranslations('checkout');

  return ({ code, status, message }) => {
    if (status === null || status >= 500) {
      return words('unreachable');
    }

    const known = KNOWN.find((each) => each === code);

    if (known !== undefined) {
      return t(known);
    }

    return message === '' ? words('refused') : message;
  };
}
