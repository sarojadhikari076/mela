import { DURATION } from './motion.js';

/**
 * When the page rail shows (after `SHOW_AFTER_MS`, so prefetched navigation never flashes it)
 * and how long it stays (`MIN_VISIBLE_MS`, so a near miss doesn't blink). Pure, so the spec can
 * drive it with a fake clock; `page-rail.tsx` renders it.
 */

/** Work faster than this is work nobody needed to be told about. */
export const SHOW_AFTER_MS = DURATION.base;

/** Once the rail is up it owes the eye long enough to be read as deliberate. */
export const MIN_VISIBLE_MS = DURATION.slow * 2;

export type PendingWorkStore = {
  /** Starts one piece of work; the returned end is safe to call twice (Strict Mode cleanup). */
  begin: () => () => void;
  /** Whether the rail should be on screen *now*, the thresholds above already applied. */
  isShowing: () => boolean;
  /** Whether anything is in flight now, without the display delays: for `LiveProvider`. */
  isBusy: () => boolean;
  /**
   * Runs `run` once nothing is in flight, at once if nothing is; one-shot, cancellable, and
   * deduplicated. Separate from `subscribe`, which reports only what the rail paints.
   */
  whenIdle: (run: () => void) => () => void;
  /** `useSyncExternalStore`'s half of the contract. */
  subscribe: (listener: () => void) => () => void;
  /** Drops every timer and listener, for a provider leaving the page. */
  stop: () => void;
};

/** Counts in-flight work, so the rail comes down only when the last of several finishes. */
export function createPendingWorkStore(): PendingWorkStore {
  const listeners = new Set<() => void>();
  const idleWaiters = new Set<() => void>();
  let count = 0;
  let isShowing = false;
  let shownAt = 0;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;

  function announce(): void {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function clearShowTimer(): void {
    if (showTimer !== undefined) {
      clearTimeout(showTimer);
      showTimer = undefined;
    }
  }

  function clearHideTimer(): void {
    if (hideTimer !== undefined) {
      clearTimeout(hideTimer);
      hideTimer = undefined;
    }
  }

  function show(): void {
    showTimer = undefined;
    isShowing = true;
    shownAt = Date.now();
    announce();
  }

  function hide(): void {
    hideTimer = undefined;
    isShowing = false;
    announce();
  }

  function begin(): () => void {
    count += 1;

    if (count === 1) {
      // A burst during the minimum keeps the rail and its clock, so quick clicks don't blink it.
      clearHideTimer();

      if (!isShowing) {
        showTimer = setTimeout(show, SHOW_AFTER_MS);
      }
    }

    let hasEnded = false;

    return () => {
      if (hasEnded) {
        return;
      }

      hasEnded = true;
      count -= 1;

      if (count > 0) {
        return;
      }

      // Waiters run now; the rail still owes the eye its minimum.
      if (idleWaiters.size > 0) {
        const waiting = [...idleWaiters];

        idleWaiters.clear();

        for (const run of waiting) {
          run();
        }
      }

      if (!isShowing) {
        // It never got as far as the screen, so there is nothing to take down.
        clearShowTimer();

        return;
      }

      hideTimer = setTimeout(hide, Math.max(0, MIN_VISIBLE_MS - (Date.now() - shownAt)));
    };
  }

  return {
    begin,
    isShowing: () => isShowing,
    isBusy: () => count > 0,
    whenIdle: (run) => {
      if (count === 0) {
        run();

        return () => undefined;
      }

      idleWaiters.add(run);

      return () => {
        idleWaiters.delete(run);
      };
    },
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    stop: () => {
      clearShowTimer();
      clearHideTimer();
      listeners.clear();
      // Dropped rather than run: a provider leaving the page has no page left to refresh.
      idleWaiters.clear();
      count = 0;
      isShowing = false;
    },
  };
}
