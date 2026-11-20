import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { keepAsking, retryDelay } from './reconnect.js';

/** UX-20: one slow answer used to leave "can't reach the server" up while the form worked. */
describe('reconnecting', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('backs off 1, 2, 4 and 8 seconds, then asks every 15', () => {
    expect([0, 1, 2, 3, 4, 9].map(retryDelay)).toEqual([
      1_000, 2_000, 4_000, 8_000, 15_000, 15_000,
    ]);
  });

  it('stops asking once the server answers', async () => {
    const ask = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    keepAsking({ ask });
    await vi.advanceTimersByTimeAsync(1_000);
    expect(ask).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(ask).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('asks at once when the phone may have signal again', async () => {
    let wake: () => void = () => undefined;
    const ask = vi.fn().mockResolvedValue(true);

    keepAsking({
      ask,
      signal: {
        onWake: (next) => {
          wake = next;
          return () => undefined;
        },
      },
    });
    wake();
    await vi.advanceTimersByTimeAsync(0);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('asks no more once stopped', async () => {
    const ask = vi.fn().mockResolvedValue(false);
    const stop = keepAsking({ ask });

    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(ask).not.toHaveBeenCalled();
  });
});
