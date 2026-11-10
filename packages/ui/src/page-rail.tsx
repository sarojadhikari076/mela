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
 * The page rail: one line under the header saying that something is on its way.
 *
 * ## What it is for
 *
 * A page that fetches on the server has a gap between the click and the paint, and on a slow
 * network or a slow API that gap is long enough to look like nothing happened. `loading.tsx`
 * covers the case where a whole segment is replaced, but it says nothing about the two cases that
 * make the dashboard feel stuck: a route that has not been prefetched yet, and a change that
 * keeps the same segment -- a filter, a sort, a page, a day range -- where Next re-renders in
 * place and no loading boundary is remounted at all.
 *
 * ## Why a registry, and not a router listener
 *
 * The usual recipe for this is to patch `history.pushState` and intercept clicks on anchors, and
 * it is wrong in ways that show: it starts on a click that may be a same-page anchor, it ends on
 * a timer or on a `pathname` effect rather than on the work actually finishing, and it cannot see
 * a `router.push` inside a transition or a search-param change at all. So nothing here guesses.
 * Every publisher is a component that already knows, from an official API, that it is waiting --
 * Next's `useLinkStatus` for a link, React's `useTransition` for everything else -- and hands that
 * boolean to `usePendingWork`. The store counts them. The rail reads the count.
 *
 * ## Why an external store rather than state in the provider
 *
 * The provider wraps the whole shell, and the publishers are scattered through it. Holding the
 * count in `useState` would re-render every page in the app each time a link began or finished
 * waiting, to move two pixels of rail. `useSyncExternalStore` means the rail is the only thing
 * that subscribes, so the cost of reporting is paid by the reporter alone.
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

/**
 * Reports one piece of in-flight work for as long as `isPending` is true.
 *
 * Outside a provider this does nothing, deliberately. The link components that call it are shared
 * by shells that have a rail and by the sign-in and invite pages that do not, and a link that
 * threw depending on where it was rendered would be a worse bargain than a link that stays quiet.
 */
export function usePendingWork(isPending: boolean): void {
  const store = use(PendingWorkContext);

  useEffect(() => {
    if (!store || !isPending) {
      return;
    }

    return store.begin();
  }, [store, isPending]);
}

/**
 * The shell's counter, for the one kind of caller that has to *ask* rather than report.
 *
 * Everything else here publishes: it knows it is waiting and says so. `LiveProvider` is the other
 * way round -- it is about to refresh the page behind the person's back, and what it needs to know
 * first is whether they are already waiting for one they asked for. Null outside a provider, for
 * the same reason `usePendingWork` does nothing there.
 */
export function usePendingWorkStore(): PendingWorkStore | null {
  return use(PendingWorkContext);
}

export type PendingWorkProps = { isPending: boolean };

/**
 * The hook as a component, for the one case that needs it: `useLinkStatus` has to be called from
 * a descendant of the `<Link>` it reports on, so a house link puts this inside its anchor. It
 * renders nothing, so it changes no layout.
 */
export function PendingWork({ isPending }: PendingWorkProps) {
  usePendingWork(isPending);

  return null;
}

const NO_STORE = () => () => undefined;
const NOT_SHOWING = () => false;

/**
 * The rail itself. It takes its colour from `--accent`, so an organiser's brand colour carries
 * here like it does everywhere else, and it is positioned by `page-rail` in `motion.css` against
 * the nearest positioned ancestor -- which is the header, so it sits on the header's bottom
 * border and shifts no layout.
 *
 * `aria-hidden`, which is the same call `work-rail` makes on a button, for the same reason: the
 * words are already somewhere else. Next's route announcer reads the new page's title out on a
 * navigation, and a list announces what its filter found through the `role="status"` count in its
 * own footer. A third voice saying "loading" on every click would be noise, not help.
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
