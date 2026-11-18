import { useEffect } from 'react';

/** 1s, 2s, 4s, 8s, then every 15s: quick while a gate's signal flickers, gentle once it's gone. */
const FIRST_DELAYS_MS = [1_000, 2_000, 4_000, 8_000];
const STEADY_DELAY_MS = 15_000;

/** How long to wait before the next try, counting from zero (decision 794). */
export function retryDelay(attempt: number): number {
  return FIRST_DELAYS_MS[attempt] ?? STEADY_DELAY_MS;
}

export type Reconnect = {
  /** Asks once. True when the server answered, which ends the retrying. */
  ask: () => Promise<boolean>;
  /** Wakes the next try now: the phone came back online, or the app was brought to the front. */
  signal?: { onWake: (wake: () => void) => () => void };
};

/**
 * Asks until the server answers, by the schedule above, and at once when the phone says it may
 * have signal again. Returns a function that stops it.
 */
export function keepAsking({ ask, signal }: Reconnect): () => void {
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // An object, so a stop that lands while a try is waiting is seen when it returns.
  const run = { isStopped: false, isAsking: false };
  const hasStopped = () => run.isStopped;

  async function tryNow() {
    clearTimeout(timer);

    if (run.isStopped || run.isAsking) {
      return;
    }

    run.isAsking = true;

    const answered = await ask().catch(() => false);

    run.isAsking = false;

    if (answered || hasStopped()) {
      stop();
      return;
    }

    timer = setTimeout(() => void tryNow(), retryDelay(attempt));
    attempt += 1;
  }

  const unsubscribe = signal?.onWake(() => {
    void tryNow();
  });

  function stop() {
    run.isStopped = true;
    clearTimeout(timer);
    unsubscribe?.();
  }

  timer = setTimeout(() => void tryNow(), retryDelay(attempt));
  attempt += 1;

  return stop;
}

/** Keeps asking while `isWaiting`, by the schedule above. `ask` must keep its identity. */
export function useRetryWhile(isWaiting: boolean, ask: () => Promise<boolean>): void {
  useEffect(() => {
    if (!isWaiting) {
      return;
    }

    return keepAsking({ ask, signal: { onWake: browserWake } });
  }, [isWaiting, ask]);
}

/** The browser's own hints that signal may be back: going online, and the app coming to the front. */
function browserWake(wake: () => void): () => void {
  const onVisible = () => {
    if (document.visibilityState === 'visible') {
      wake();
    }
  };

  window.addEventListener('online', wake);
  document.addEventListener('visibilitychange', onVisible);

  return () => {
    window.removeEventListener('online', wake);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
