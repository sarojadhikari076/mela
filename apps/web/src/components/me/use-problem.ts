'use client';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';

import { useProblemText } from '../../lib/use-problem-text';

/** A refused or failed call, as `attempt` gives it. */
export type Failure = { message: string; code: string | null; status?: number | null };

/**
 * What to tell the person about a call that failed, in the page's language: a refusal by its code
 * (`useProblemText`), and a call that never reached Mela in the one network vocabulary (doc 04).
 */
export function useProblem(): (failure: Failure) => string {
  const sayProblem = useProblemText();
  const t = useTranslations('me');

  return useCallback(
    (failure) =>
      failure.code === null && (failure.status ?? null) === null
        ? t('unreachable')
        : sayProblem(failure),
    [sayProblem, t],
  );
}
