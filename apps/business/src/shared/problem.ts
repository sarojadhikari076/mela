import type { attempt } from '@mela/api-client';
import type { ProblemCode } from '@mela/contracts';
import { useLocale, useTranslations } from 'use-intl';

/** A refused or failed request, as `attempt` gives it. */
export type Failure = Extract<Awaited<ReturnType<typeof attempt>>, { ok: false }>;

/** The API's problem codes the app says in its own words; the rest keep the API's (doc 08). */
const KNOWN = [
  'SLOT_TAKEN',
  'SLOT_NOT_FOUND',
  'SLOT_IN_PAST',
  'SLOT_IS_FREE',
  'BOOKING_TERMS_MISSING',
  'FORBIDDEN',
  'PASSWORD_ALREADY_SET',
  'EMAIL_ADDRESS_NEEDED',
  'BOOKINGS_STILL_STANDING',
  'BOOKING_CURRENCY_CHANGED',
  'DATABASE_BUSY',
] as const satisfies readonly ProblemCode[];

const isKnown = (code: string | null): code is (typeof KNOWN)[number] =>
  KNOWN.some((known) => known === code);

/**
 * Says what went wrong in the account's language, as the dashboard does (decision 442): a code
 * the app knows from its own words, a request that never reached the server as such, and anything
 * else in the API's English, or a plain "try again" in Nepali.
 */
export function useProblem(): (failure: Failure) => string {
  const t = useTranslations('problem');
  const language = useLocale();

  return ({ code, status, message }) => {
    if (isKnown(code)) {
      return t(code);
    }

    if (code === null && status === null) {
      return t('unreachable');
    }

    return language === 'en' ? message : t('failed');
  };
}
