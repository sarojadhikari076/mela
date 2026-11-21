'use client';

import type { DoorState } from '@mela/door-core';
import { useCallback, useRef, useState } from 'react';

import { forget, seal } from './vault';

/** What this phone holds for one event, sealed in the vault on every change. */
export function useDoorVault(vaultName: string) {
  const [state, setState] = useState<DoorState | null>(null);
  const current = useRef<DoorState | null>(null);
  const chain = useRef<Promise<unknown>>(Promise.resolve());

  const commit = useCallback(
    async (next: DoorState | null) => {
      current.current = next;
      setState(next);

      if (next) {
        await seal(vaultName, next);
      } else {
        await forget(vaultName);
      }
    },
    [vaultName],
  );

  /** What the vault already held, put back without sealing it again. */
  const restore = useCallback((saved: DoorState | null) => {
    current.current = saved;
    setState(saved);
  }, []);

  /** Runs one change after another, so state is never read half-written. */
  const exclusive = useCallback(<Result>(work: () => Promise<Result>): Promise<Result> => {
    const run = chain.current.then(work, work);

    chain.current = run.catch(() => undefined);

    return run;
  }, []);

  return { state, current, commit, restore, exclusive };
}
