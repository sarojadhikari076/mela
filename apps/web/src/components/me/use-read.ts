'use client';

import { attempt } from '@mela/api-client';
import { useCallback, useEffect, useEffectEvent, useState } from 'react';

import { useProblem } from './use-problem';

/** One of the generated client's calls, as `attempt` takes it. */
export type ReadCall = Parameters<typeof attempt>[0];

/** What a read came to: still on its way, the data, none of the account's, or why not. */
export type Loaded<Data> =
  | { state: 'loading' }
  | { state: 'ready'; data: Data }
  /** A 404 or 403: not there, or not this account's to see. */
  | { state: 'missing' }
  | { state: 'failed'; problem: string };

export type Read<Data> = {
  loaded: Loaded<Data>;
  /** The data once it has arrived, kept while it is read again after a change. */
  data: Data | null;
  /** Reads it again, keeping what is shown until the answer arrives. */
  reload: () => void;
};

/**
 * How every page of `/me` reads (ADR 0015): in the browser, through the storefront's own `/v1`,
 * which carries its `mela-shop` session to the account's, functions', contacts' and family routes
 * only. The pages stay the same for everyone and are cached as the rest of the storefront is, the
 * storefront's server never holds a person's cookie, and a change is shown by reading again.
 *
 * One small hook rather than a query library: each read belongs to one screen, the account sees
 * a handful of rows, and nothing is shared between screens that a second fetch wouldn't settle.
 * `key` names what is read; a new key reads afresh, and null waits (for an id still to come).
 */
export function useRead<Data>(
  key: string | null,
  call: ReadCall,
  parse: (data: unknown) => Data,
): Read<Data> {
  const sayProblem = useProblem();
  const [loaded, setLoaded] = useState<{ key: string | null; value: Loaded<Data> }>({
    key,
    value: { state: 'loading' },
  });
  const [tries, setTries] = useState(0);

  // The call and its parser are whatever this render wrote; only the key decides a new read.
  const read = useEffectEvent(async (): Promise<Loaded<Data>> => {
    const result = await attempt(call);

    if (result.ok) {
      return { state: 'ready', data: parse(result.data) };
    }

    return result.status === 404 || result.status === 403
      ? { state: 'missing' }
      : { state: 'failed', problem: sayProblem(result) };
  });

  useEffect(() => {
    if (key === null) {
      return;
    }

    let isCurrent = true;

    void read().then((value) => {
      if (isCurrent) {
        setLoaded({ key, value });
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [key, tries]);

  const reload = useCallback(() => {
    setTries((count) => count + 1);
  }, []);

  // Another key's answer is never shown for this one.
  const value: Loaded<Data> = loaded.key === key ? loaded.value : { state: 'loading' };

  return { loaded: value, data: value.state === 'ready' ? value.data : null, reload };
}
