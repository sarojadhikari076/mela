import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withDeadline } from './deadline.js';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('asking with a deadline (decisions 1005 and 1007)', () => {
  it('aborts a request that takes too long', async () => {
    const asked = withDeadline(2500, (signal) => {
      const { promise, reject } = Promise.withResolvers<string>();

      signal.addEventListener('abort', () => {
        reject(new Error('aborted'));
      });

      return promise;
    });

    vi.advanceTimersByTime(2500);

    await expect(asked).rejects.toThrow('aborted');
  });

  it('leaves no timer behind once it is answered, so a woken app can sleep again', async () => {
    let seen: AbortSignal | undefined;

    await expect(
      withDeadline(20_000, (signal) => {
        seen = signal;

        return Promise.resolve('sent');
      }),
    ).resolves.toBe('sent');

    expect(vi.getTimerCount()).toBe(0);
    expect(seen?.aborted).toBe(false);
  });
});
