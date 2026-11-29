'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback } from 'react';

import type en from '../../messages/en.json';

type ProblemCode = keyof (typeof en)['problems'];

/** What `attempt` says of a call that failed. */
type Failure = { message: string; code: string | null };

/**
 * What to tell the buyer about a failed call, in their language (decision 440). The API writes its
 * problems in English, so on an English page its own words stand: they are the most specific,
 * such as naming the wallet a payment is open in. On a Nepali page a problem a buyer can meet is
 * said from `messages/ne.json` by its code, and anything else is left in the API's English rather
 * than guessed.
 */
export function useProblemText(): (failure: Failure) => string {
  const t = useTranslations('problems');
  const locale = useLocale();

  return useCallback(
    ({ message, code }) =>
      locale !== 'en' && code !== null && t.has(code as ProblemCode)
        ? t(code as ProblemCode)
        : message,
    [locale, t],
  );
}
