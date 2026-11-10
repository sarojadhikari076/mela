import { DURATION } from './motion.js';

/**
 * Whether to tell someone that work is in flight, and for how long to keep saying it.
 *
 * Pure on purpose: this is the half of the page rail that decides, and `page-rail.tsx` is the half
 * that renders. A policy made of two thresholds and a counter is the part that can be got wrong
 * in ways nobody notices by looking, so it lives where `pending-work.spec.ts` can drive it with a
 * fake clock.
 *
 * ## The two thresholds, and why a rail without them is worse than no rail
 *
 * Nothing is shown for the first `SHOW_AFTER_MS`. Most navigation in this app is prefetched and
 * lands inside a frame or two, so a rail that appeared the instant a link was clicked would flash
 * on every click and mean nothing on the slow ones. Work that finishes inside the delay shows
 * nothing at all: the fast path never paints.
 *
 * Once shown it stays for `MIN_VISIBLE_MS`. Without that, work finishing just after the delay
 * paints the rail for a few milliseconds and tears it away again, which reads as a glitch rather
 * than as an answer -- the same problem arriving from the other side.
 *
 * Both are compositions of doc 04's duration scale rather than new numbers, for the same reason
 * `work-rail` composes its traverse: the vocabulary is four durations, and a rail is not a fifth
 * thing that moves.
 */

/** Work faster than this is work nobody needed to be told about. */
export const SHOW_AFTER_MS = DURATION.base;

/** Once the rail is up it owes the eye long enough to be read as deliberate. */
export const MIN_VISIBLE_MS = DURATION.slow * 2;

export type PendingWorkStore = {
  /**
   * Counts one piece of work as started, and returns the function that ends it. Calling that
   * function twice is safe and counts once, so a React effect may clean up more than once -- which
   * it does under Strict Mode -- without the count drifting below zero and stranding the rail.
   */
  begin: () => () => void;
  /** Whether the rail should be on screen *now*, the thresholds above already applied. */
  isShowing: () => boolean;
  /**
   * Whether anything is in flight *now*, with none of the display policy applied.
   *
   * Deliberately not `isShowing`. That one answers "should the rail be painted", which is late on
   * purpose -- it waits `SHOW_AFTER_MS` -- and slow to go on purpose -- it owes `MIN_VISIBLE_MS`.
   * Both of those are lies to a caller asking whether it may interrupt the person: work that will
   * land in 50ms still must not be interrupted, and work that finished 200ms ago is no longer in
   * anybody's way. `LiveProvider` is that caller.
   */
  isBusy: () => boolean;
  /**
   * Runs `run` once nothing is in flight: immediately when nothing is, otherwise at the moment
   * the last piece of work ends. One-shot, and the returned function cancels the wait.
   *
   * A waiter is held in a set, so registering the same function twice -- which is what a caller
   * with a stable callback does when several beats pass while one navigation is still in flight --
   * leaves one waiter rather than a growing pile.
   *
   * Separate from `subscribe` on purpose. `subscribe` is the rail's, and the rail is told only
   * when what it paints changes -- starting work is not news to it. A caller that wants to act in
   * the gaps between the person's own work needs the opposite: the moments nothing is pending,
   * which `subscribe` deliberately does not report.
   */
  whenIdle: (run: () => void) => () => void;
  /** `useSyncExternalStore`'s half of the contract. */
  subscribe: (listener: () => void) => () => void;
  /** Drops every timer and listener, for a provider leaving the page. */
  stop: () => void;
};

/**
 * A counter of in-flight work, with the show and hide policy attached.
 *
 * It counts rather than holding a boolean because several things are legitimately pending at once
 * -- a link click while a list is still filtering -- and the rail may only come down when the last
 * of them is done. A boolean would be switched off by whichever finished first.
 */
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
      /*
       * A second burst arriving while the first is serving out its minimum keeps the rail it
       * already has, and keeps the clock it was shown on. Restarting either would blink the rail
       * between two links clicked in quick succession, which is exactly the moment it is meant to
       * be reassuring.
       */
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

      /*
       * Before the rail's own bookkeeping, because the two answer to different clocks: the rail
       * still owes the eye `MIN_VISIBLE_MS`, while anyone waiting for a clear run has one now.
       */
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
