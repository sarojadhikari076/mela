import type { ProblemCode } from '@mela/contracts';
import { useTranslations } from 'use-intl';

/**
 * The refusals a family, its guests, its relatives abroad and a buyer asking for help can meet, said
 * in both languages.
 */
const KNOWN = [
  'TOO_MANY_REQUESTS',
  'BOT_CHECK_FAILED',
  'PHONE_NOT_TEXTABLE',
  'PHONE_CODE_LIMIT',
  'SMS_UNAVAILABLE',
  'LOOKUP_CODE_NOT_VALID',
  'FAMILY_BOOKING_NOT_FOUND',
  'FAMILY_SESSION_NOT_VALID',
  'FAMILY_PROOF_NOT_FRESH',
  'FAMILY_NOT_ALLOWED',
  'NOT_THE_HOST',
  'DELEGATE_IS_HOST',
  'DELEGATE_EXISTS',
  'DELEGATE_LIMIT',
  'DELEGATE_NOT_FOUND',
  'HOUSEHOLD_NOT_FOUND',
  'HOUSEHOLD_LIMIT',
  'INVITED_BELOW_ANSWER',
  'HOUSEHOLD_NO_PHONE',
  'GUESTS_NOT_TEXTED',
  'INVITE_NOT_TEXTED',
  'INVITATION_NOT_FOUND',
  'RSVP_CLOSED',
  'RSVP_ABOVE_INVITED',
  'GIFTS_NOT_ALLOWED',
  'GIFT_TABLE_CLOSED',
  'GIFT_LIMIT',
  'GIVEN_GIFT_LIMIT',
  'GIVEN_GIFT_NOT_FOUND',
  'ABROAD_PAGE_NOT_FOUND',
  'ABROAD_PAGE_CLOSED',
  'BLESSING_LIMIT',
  'BLESSING_NOT_FOUND',
  'SAGUN_QR_NOT_UPLOADED',
  'QUOTE_NOT_FOUND',
  'QUOTE_NOT_OPEN',
  'QUOTE_ALREADY_ACCEPTED',
  'QUOTE_NO_PHONE',
  'QUOTE_CODE_LIMIT',
  'QUOTE_CODE_NOT_VALID',
  'QUOTE_NOT_TEXTED',
  // Help and rights (doc 23's B6; decisions 1048 and 1049).
  'ISSUE_NOT_FOUND',
  'ISSUE_CLOSED',
  'ISSUE_REPORTING_CLOSED',
  'FEATURE_OFF',
  'ACCOUNT_ON_A_TEAM',
  'ACCOUNT_NOT_PROVED',
  // Starting a function (decision 1115).
  'OCCASION_LIMIT',
  'OCCASION_DATE_PASSED',
  'PLACE_NOT_FOUND',
  'OCCASION_PLACE_REQUIRED',
] as const satisfies readonly ProblemCode[];

/** What `attempt` says of a call that failed. */
export type Failure = { message: string; code: string | null; status: number | null };

/**
 * A refused call in the reader's words (decision 440): no answer, or the server failing, says to
 * check the signal; a code a family can meet has its own sentence in English and Nepali; anything
 * else is the API's own detail, which is English, rather than a guess.
 */
export function useProblemWords(): (failure: Failure) => string {
  const t = useTranslations('problems');
  const code = useTranslations('code');

  return ({ message, code: problem, status }) => {
    if (status === null || status >= 500) {
      return code('unreachable');
    }

    const known = KNOWN.find((each) => each === problem);

    return known === undefined ? message : t(known);
  };
}
