import { useEffect, useState, useSyncExternalStore } from 'react';
import { z } from 'zod';

import { PHONE } from '../../shared/phone';

/** How many a phone remembers, newest first. */
const KEPT = 6;
const KEY = 'recent-searches';

const searchesSchema = z.array(z.string()).max(KEPT);

function read(): string[] {
  try {
    const kept = PHONE.read(KEY);

    return kept === null ? [] : (searchesSchema.safeParse(JSON.parse(kept)).data ?? []);
  } catch {
    return [];
  }
}

let searches = read();
const listeners = new Set<() => void>();

function keep(next: string[]): void {
  searches = next;
  PHONE.write(KEY, JSON.stringify(next));

  for (const listener of listeners) {
    listener();
  }
}

/**
 * What this phone searched for, newest first (decision 1038): kept on the phone with its other
 * settings and never sent anywhere, so the Search tab opens with the last few a tap away.
 */
export function useRecentSearches() {
  const recent = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    () => searches,
  );

  return {
    recent,
    remember: (query: string) => {
      const said = query.trim();

      if (said.length >= 2) {
        const others = searches.filter((kept) => kept.toLowerCase() !== said.toLowerCase());

        keep([said, ...others].slice(0, KEPT));
      }
    },
    clear: () => {
      keep([]);
    },
  };
}

/** The value once it has stopped changing for `ms`, so a search asks once a pause, not a key. */
export function useSettled<Value>(value: Value, ms = 300): Value {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, ms);

    return () => {
      clearTimeout(timer);
    };
  }, [value, ms]);

  return settled;
}
