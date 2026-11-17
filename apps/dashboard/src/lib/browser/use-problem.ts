'use client';

import { limitReachedMetaSchema } from '@mela/contracts';
import { useLocale, useMessages, useTranslations } from 'next-intl';
import { useCallback } from 'react';

/** A refused or failed request, as `attempt` and `problemOf` give it. */
export type Failure = {
  message: string;
  code: string | null;
  status?: number | null;
  /** The problem's own detail, such as which limit refused it. */
  meta?: unknown;
};

type ProblemWords = ReturnType<typeof useMessages>['problem'];

function isProblemCode(words: ProblemWords, code: string): code is keyof ProblemWords {
  return Object.hasOwn(words, code);
}

/** A problem that names how many, such as the bookings standing on a hall (decision 678). */
function countIn(meta: unknown): { count: number } | undefined {
  const count = (meta as { count?: unknown } | null | undefined)?.count;

  return typeof count === 'number' ? { count } : undefined;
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
  const limits = useTranslations('limits');
  const language = useLocale();
  const { problem } = useMessages();

  return useCallback(
    ({ message, code, status = null, meta }: Failure, unreachable?: string) => {
      // A limit names itself and its numbers, said in the person's language (decision 496).
      const limit = code === 'LIMIT_REACHED' ? limitReachedMetaSchema.safeParse(meta) : null;

      if (limit?.success) {
        const { used, max } = limit.data;

        return t('LIMIT_REACHED', { used, max, limit: limits(limit.data.limit) });
      }

      if (language === 'en') {
        return message;
      }

      if (code === null) {
        return status === null ? (unreachable ?? t('unreachable')) : message;
      }

      return isProblemCode(problem, code) ? t(code, countIn(meta)) : message;
    },
    [language, limits, problem, t],
  );
}
