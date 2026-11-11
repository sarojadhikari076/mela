'use client';

import { useCallback } from 'react';

import { useProblem, type Failure } from './use-problem';

/**
 * A failed save, said in the account's language. A 409 means the record changed since the page
 * read it, which `stale` says along with what to do; anything else is the API's own problem.
 */
export function useStaleProblem(stale: string): (failure: Failure) => string {
  const sayProblem = useProblem();

  return useCallback(
    (failure: Failure) => (failure.status === 409 ? stale : sayProblem(failure)),
    [stale, sayProblem],
  );
}
