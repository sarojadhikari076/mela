'use client';

import {
  createContext,
  use,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import { createPendingWorkStore, type PendingWorkStore } from './pending-work.js';

/**
 * The page rail: one line under the header while a page or an in-place change (a filter, a sort)
 * is on its way, which no `loading.tsx` covers. Publishers report through `usePendingWork` from
 * official signals (`useLinkStatus`, `useTransition`), never by patching history; the count is an
 * external store so only the rail re-renders.
 */
const PendingWorkContext = createContext<PendingWorkStore | null>(null);

export type PendingWorkProviderProps = { children: ReactNode };

/**
 * Owns one counter for one shell. Each app's shell mounts this once, around both the rail and
 * everything that can report to it.
 */
export function PendingWorkProvider({ children }: PendingWorkProviderProps) {
  // `useState`'s initialiser, not `useMemo`: React may drop a memo, and a new store mid-session
  // would strand the count of whatever is in flight.
  const [store] = useState(createPendingWorkStore);

  useEffect(() => {
    return () => {
      store.stop();
    };
  }, [store]);

  return <PendingWorkContext.Provider value={store}>{children}</PendingWorkContext.Provider>;
}

/** Reports work in flight while `isPending` is true. Does nothing outside a provider, as on sign-in. */
export function usePendingWork(isPending: boolean): void {
  const store = use(PendingWorkContext);

  useEffect(() => {
    if (!store || !isPending) {
      return;
    }

    return store.begin();
  }, [store, isPending]);
}

/** The shell's counter, for `LiveProvider`, which asks before refreshing. Null outside a provider. */
export function usePendingWorkStore(): PendingWorkStore | null {
  return use(PendingWorkContext);
}

export type PendingWorkProps = { isPending: boolean };

/** `usePendingWork` as a component, for `useLinkStatus`, which must sit inside its `<Link>`. */
export function PendingWork({ isPending }: PendingWorkProps) {
  usePendingWork(isPending);

  return null;
}

const NO_STORE = () => () => undefined;
const NOT_SHOWING = () => false;

/**
 * The rail, in `--accent`, on the bottom border of the nearest positioned ancestor (the header).
 * `aria-hidden`: the route announcer and each list's status count already say it.
 */
export function PageRail() {
  const store = use(PendingWorkContext);
  const isShowing = useSyncExternalStore(
    store?.subscribe ?? NO_STORE,
    store?.isShowing ?? NOT_SHOWING,
    // The server never renders it: there is nothing pending on a first paint, and rendering it
    // there would put a rail on screen for the duration of hydration on every page.
    NOT_SHOWING,
  );

  if (!isShowing) {
    return null;
  }

  return <span aria-hidden className="page-rail" />;
}
