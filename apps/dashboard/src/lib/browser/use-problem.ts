'use client';

import { useLocale, useMessages, useTranslations } from 'next-intl';
import { useCallback } from 'react';

/** A refused or failed request, as `attempt` and `problemOf` give it. */
export type Failure = { message: string; code: string | null; status?: number | null };

type ProblemWords = ReturnType<typeof useMessages>['problem'];

function isProblemCode(words: ProblemWords, code: string): code is keyof ProblemWords {
  return Object.hasOwn(words, code);
}

/**
 * Says what went wrong in the account's language (decision 442). The API writes its problems in
 * English with a stable `code` (doc 08), so a code the `problem` messages know is said from them,
 * and anything else keeps the API's own words. English is left exactly as the API wrote it, since
 * a problem's detail can say more than its code's title.
 *
 * A failure with neither a code nor a status never reached the server: it is said as `unreachable`
 * when the caller has its own words for that, and as the `problem` messages' otherwise.
 */
export function useProblem(): (failure: Failure, unreachable?: string) => string {
  const t = useTranslations('problem');
  const language = useLocale();
  const { problem } = useMessages();

  return useCallback(
    ({ message, code, status = null }: Failure, unreachable?: string) => {
      if (language === 'en') {
        return message;
      }

      if (code === null) {
        return status === null ? (unreachable ?? t('unreachable')) : message;
      }

      return isProblemCode(problem, code) ? t(code) : message;
    },
    [language, problem, t],
  );
}
