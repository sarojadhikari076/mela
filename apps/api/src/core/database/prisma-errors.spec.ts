import { describe, expect, it } from 'vitest';

import { retryOnUniqueViolation } from './prisma-errors.js';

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
