'use client';

import { useBrowserValue } from '@mela/ui';
import { useEffect, useState } from 'react';

import { wipeGiftTable } from '../gifts/gift-vault';

import { forgetFamilySession, readFamilyToken } from './family-session';

const UNAUTHORISED = 401;
const SERVER_ERROR = 500;

/** What a page shows: the gate, nothing there, no answer, or what it loaded. */
export type FamilyLoaded<Data> =
  | { state: 'loading' }
  | { state: 'gate' }
  | { state: 'missing' }
  | { state: 'unreachable' }
  | { state: 'ready'; data: Data };

type Answered<Data> = FamilyLoaded<Data> & { token: string };

/** What a failed call means here: prove the number again, nothing there, or no answer at all. */
export function failureOf(status: number | null): 'gate' | 'missing' | 'unreachable' {
  if (status === UNAUTHORISED) {
    return 'gate';
  }

  return status !== null && status < SERVER_ERROR ? 'missing' : 'unreachable';
}

/** Not yet known on the server and the first render; then the kept proof, or null. */
const NOT_READ = undefined;

/**
 * The proof kept on this phone, and what a page loads with it (decision 923): the gate when there
 * is none or the API refuses it, and `load`'s answer otherwise. An answer is kept with the proof
 * it was for, so a new proof never shows the last number's booking, and a reload after a change
 * keeps the page on screen until the new answer comes.
 */
export function useFamilyData<Data>(load: (token: string) => Promise<FamilyLoaded<Data>>) {
  const stored = useBrowserValue<string | null | undefined>(readFamilyToken, NOT_READ);
  // `undefined` until the page proves or forgets a number itself; then that wins over storage.
  const [chosen, setChosen] = useState<string | null | undefined>(undefined);
  const [tries, setTries] = useState(0);
  const [answered, setAnswered] = useState<Answered<Data> | null>(null);
  const token = chosen === undefined ? stored : chosen;

  useEffect(() => {
    if (!token) {
      return;
    }

    let isCurrent = true;

    void load(token).then((next) => {
      if (!isCurrent) {
        return;
      }

      if (next.state === 'gate') {
        forgetFamilySession();
        setChosen(null);
      }

      setAnswered({ ...next, token });
    });

    return () => {
      isCurrent = false;
    };
  }, [token, tries, load]);

  let loaded: FamilyLoaded<Data> = { state: 'loading' };

  if (token === null) {
    loaded = { state: 'gate' };
  } else if (answered !== null && answered.token === token) {
    loaded = answered;
  }

  return {
    token: token ?? null,
    loaded,
    proved: (proof: string) => {
      setChosen(proof);
    },
    reload: () => {
      setTries((count) => count + 1);
    },
    signOut: () => {
      forgetFamilySession();
      // The gift table's unsent gifts and its key go too: signing out leaves nothing (952).
      void wipeGiftTable();
      setChosen(null);
    },
  };
}
