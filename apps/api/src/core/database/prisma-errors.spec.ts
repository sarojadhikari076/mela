import { describe, expect, it } from 'vitest';

import { isLockTimeout, retryOnUniqueViolation } from './prisma-errors.js';

const taken = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

describe('retryOnUniqueViolation', () => {
  it('runs the write again after a unique violation, and returns what the next run returns', async () => {
    const results: (Error | string)[] = [taken, 'written'];
    let runs = 0;

    const written = await retryOnUniqueViolation(3, () => {
      const next = results[runs];
      runs += 1;

      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    });

    expect(written).toBe('written');
    expect(runs).toBe(2);
  });

  it('stops after the last attempt and throws its refusal', async () => {
    let runs = 0;

    await expect(
      retryOnUniqueViolation(3, () => {
        runs += 1;

        return Promise.reject(taken);
      }),
    ).rejects.toBe(taken);
    expect(runs).toBe(3);
  });

  it('throws any other error at once, without running the write again', async () => {
    const broken = new Error('connection lost');
    let runs = 0;

    await expect(
      retryOnUniqueViolation(3, () => {
        runs += 1;

        return Promise.reject(broken);
      }),
    ).rejects.toBe(broken);
    expect(runs).toBe(1);
  });
});

describe('isLockTimeout (decision 1072)', () => {
  it('knows the database giving up on a lock, by its words or its SQLSTATE', () => {
    expect(isLockTimeout(new Error('canceling statement due to lock timeout'))).toBe(true);
    expect(isLockTimeout(new Error('query failed', { cause: new Error('55P03') }))).toBe(true);
    expect(isLockTimeout({ cause: { originalCode: '55P03' } })).toBe(true);
  });

  it('is false for any other failure', () => {
    expect(isLockTimeout(taken)).toBe(false);
    expect(isLockTimeout(new Error('canceling statement due to statement timeout'))).toBe(false);
    expect(isLockTimeout(null)).toBe(false);
  });
});
