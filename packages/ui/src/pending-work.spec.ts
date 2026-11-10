import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createPendingWorkStore,
  MIN_VISIBLE_MS,
  SHOW_AFTER_MS,
  type PendingWorkStore,
} from './pending-work.js';

/**
 * The page rail's policy. Everything here is about timing, and timing is the part of a loading
 * indicator that decides whether it helps or irritates: a rail that flashes on a fast navigation
 * is worse than no rail, and one that goes while the page is still coming is a lie.
 *
 * A fake clock throughout, so the thresholds are asserted rather than waited for.
 */
let store: PendingWorkStore;

beforeEach(() => {
  vi.useFakeTimers();
  store = createPendingWorkStore();
});

afterEach(() => {
  store.stop();
  vi.useRealTimers();
});

describe('before the rail is shown', () => {
  it('shows nothing before any work starts', () => {
    expect(store.isShowing()).toBe(false);
  });

  it('shows nothing for work that finishes inside the delay', () => {
    const end = store.begin();

    vi.advanceTimersByTime(SHOW_AFTER_MS - 1);
    end();
    // The whole point of the delay: a prefetched navigation lands in a frame or two, and the rail
    // must never have painted.
    vi.advanceTimersByTime(MIN_VISIBLE_MS * 2);

    expect(store.isShowing()).toBe(false);
  });

  it('shows the rail for work still running after the delay', () => {
    store.begin();

    expect(store.isShowing()).toBe(false);

    vi.advanceTimersByTime(SHOW_AFTER_MS);

    expect(store.isShowing()).toBe(true);
  });

  it('keeps the two thresholds in the only order that works', () => {
    // The relationship is the policy, so it is stated rather than left to whoever edits the scale.
    expect(SHOW_AFTER_MS).toBeGreaterThan(0);
    expect(MIN_VISIBLE_MS).toBeGreaterThan(SHOW_AFTER_MS);
  });
});

describe('once the rail is up', () => {
  it('keeps it up for the minimum', () => {
    const end = store.begin();

    vi.advanceTimersByTime(SHOW_AFTER_MS);
    // Finished the instant it appeared. Tearing it away now is the flash the minimum exists for.
    end();

    expect(store.isShowing()).toBe(true);

    vi.advanceTimersByTime(MIN_VISIBLE_MS - 1);

    expect(store.isShowing()).toBe(true);

    vi.advanceTimersByTime(1);

    expect(store.isShowing()).toBe(false);
  });

  it('owes nothing extra to work that already outlasted the minimum', () => {
    const end = store.begin();

    vi.advanceTimersByTime(SHOW_AFTER_MS + MIN_VISIBLE_MS);
    end();
    // The eye has had its time, so the rail goes on the same tick rather than lingering.
    vi.advanceTimersByTime(0);

    expect(store.isShowing()).toBe(false);
  });

  it('does not blink between two things clicked in quick succession', () => {
    const endFirst = store.begin();

    vi.advanceTimersByTime(SHOW_AFTER_MS);
    endFirst();
    // Second click while the first is serving out its minimum.
    vi.advanceTimersByTime(MIN_VISIBLE_MS / 2);

    const endSecond = store.begin();

    expect(store.isShowing()).toBe(true);

    // The first one's hide was due about here, and must not have been left armed.
    vi.advanceTimersByTime(MIN_VISIBLE_MS);

    expect(store.isShowing()).toBe(true);

    endSecond();
    vi.advanceTimersByTime(MIN_VISIBLE_MS);

    expect(store.isShowing()).toBe(false);
  });

  it('can be used again after everything settles', () => {
    const end = store.begin();

    vi.advanceTimersByTime(SHOW_AFTER_MS);
    end();
    vi.advanceTimersByTime(MIN_VISIBLE_MS);

    expect(store.isShowing()).toBe(false);

    store.begin();
    vi.advanceTimersByTime(SHOW_AFTER_MS);

    expect(store.isShowing()).toBe(true);
  });
});

describe('counting several things at once', () => {
  it('stays up until the last of them is done', () => {
    const endFirst = store.begin();
    const endSecond = store.begin();

    vi.advanceTimersByTime(SHOW_AFTER_MS);
    endFirst();
    vi.advanceTimersByTime(MIN_VISIBLE_MS);

    // A list still filtering while a link navigates: whichever finishes first does not speak for
    // the other.
    expect(store.isShowing()).toBe(true);

    endSecond();
    vi.advanceTimersByTime(MIN_VISIBLE_MS);

    expect(store.isShowing()).toBe(false);
  });

  it('counts an end only once, however many times it is called', () => {
    const end = store.begin();
    const endOther = store.begin();

    vi.advanceTimersByTime(SHOW_AFTER_MS);
    // React cleans an effect up twice under Strict Mode. A second decrement here would take the
    // count to zero while `endOther`'s work is still running, and drop the rail early.
    end();
    end();
    end();
    vi.advanceTimersByTime(MIN_VISIBLE_MS);

    expect(store.isShowing()).toBe(true);

    endOther();
    vi.advanceTimersByTime(MIN_VISIBLE_MS);

    expect(store.isShowing()).toBe(false);
  });
});

describe('whether anything is in flight at all', () => {
  /*
   * `isBusy` is not the rail's question. It is `LiveProvider`'s: it refreshes the page behind the
   * person's back, and a refresh that lands on an uncommitted navigation supersedes it, so it has
   * to know whether they are already waiting. Both of the rail's thresholds would answer wrongly,
   * which is why this is a second reading of the same counter rather than a reuse of the first.
   */
  it('is busy the instant work starts, long before the rail would show', () => {
    store.begin();

    expect(store.isBusy()).toBe(true);
    // The very case the delay hides from the eye, and the one that must still not be interrupted.
    expect(store.isShowing()).toBe(false);
  });

  it('is idle the instant work ends, while the rail is still serving its minimum', () => {
    const end = store.begin();

    vi.advanceTimersByTime(SHOW_AFTER_MS);
    end();

    // Nothing is in anybody's way any more, so a refresh may go ahead -- even though the rail it
    // owes the eye is still up.
    expect(store.isBusy()).toBe(false);
    expect(store.isShowing()).toBe(true);
  });

  it('stays busy until the last of several things is done', () => {
    const endFirst = store.begin();
    const endSecond = store.begin();

    endFirst();

    expect(store.isBusy()).toBe(true);

    endSecond();

    expect(store.isBusy()).toBe(false);
  });

  it('is idle before anything starts and after a provider stops', () => {
    expect(store.isBusy()).toBe(false);

    store.begin();
    store.stop();

    expect(store.isBusy()).toBe(false);
  });
});

describe('waiting for a clear run', () => {
  /*
   * `whenIdle` is how `LiveProvider` gets out of the person's way: a refresh it starts while a
   * navigation is uncommitted supersedes that navigation, so it waits for one of these instead.
   */
  it('runs at once when nothing is in flight', () => {
    const run = vi.fn();

    store.whenIdle(run);

    expect(run).toHaveBeenCalledTimes(1);
  });

  it('waits for the last piece of work, then runs once', () => {
    const endFirst = store.begin();
    const endSecond = store.begin();
    const run = vi.fn();

    store.whenIdle(run);

    expect(run).not.toHaveBeenCalled();

    endFirst();

    expect(run).not.toHaveBeenCalled();

    endSecond();

    expect(run).toHaveBeenCalledTimes(1);

    // One-shot: the next thing the person does must not set it off again.
    store.begin()();

    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs before the rail has finished serving its minimum', () => {
    store.begin()();

    const end = store.begin();

    vi.advanceTimersByTime(SHOW_AFTER_MS);

    const run = vi.fn();

    store.whenIdle(run);
    end();

    // The rail is still up, and that is the rail's business. Nothing is in the way, which is this
    // caller's.
    expect(store.isShowing()).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('holds one waiter however many times the same one is registered', () => {
    const end = store.begin();
    const run = vi.fn();

    store.whenIdle(run);
    store.whenIdle(run);
    store.whenIdle(run);
    end();

    // A caller with a stable callback registers on every beat that passes while it waits.
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('lets a waiter withdraw', () => {
    const end = store.begin();
    const run = vi.fn();

    store.whenIdle(run)();
    end();

    expect(run).not.toHaveBeenCalled();
  });

  it('drops its waiters when the provider stops, rather than running them', () => {
    store.begin();

    const run = vi.fn();

    store.whenIdle(run);
    store.stop();

    // There is no page left to read again.
    expect(run).not.toHaveBeenCalled();
  });
});

describe('telling the rail', () => {
  it('reports when the answer changes, and only then', () => {
    const listener = vi.fn();

    store.subscribe(listener);

    const end = store.begin();

    // Starting work is not news: the rail is not up yet and the answer has not changed.
    expect(listener).not.toHaveBeenCalled();

    vi.advanceTimersByTime(SHOW_AFTER_MS);

    expect(listener).toHaveBeenCalledTimes(1);

    end();
    vi.advanceTimersByTime(MIN_VISIBLE_MS);

    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('lets a listener go', () => {
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    unsubscribe();
    store.begin();
    vi.advanceTimersByTime(SHOW_AFTER_MS);

    expect(listener).not.toHaveBeenCalled();
  });

  it('leaves no timer behind when it stops', () => {
    store.begin();
    store.stop();
    vi.advanceTimersByTime(SHOW_AFTER_MS * 2);

    // A provider leaving the page must not come back to life and set state on a gone component.
    expect(store.isShowing()).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });
});
