import { afterEach, describe, expect, it, vi } from 'vitest';

import { byPage, drain, TimeBudget, type Page } from './batches.js';

const ample = () => new TimeBudget(60_000);

describe('drain', () => {
  it('takes batches until one comes back short', async () => {
    const batches = [3, 3, 1, 3];
    const takeBatch = vi.fn(() => Promise.resolve(batches.shift() ?? 0));

    expect(await drain(takeBatch, { batchSize: 3, budget: ample() })).toBe(7);
    expect(takeBatch).toHaveBeenCalledTimes(3);
  });

  it('stops with a full batch once the budget is spent', async () => {
    const takeBatch = vi.fn(() => Promise.resolve(3));

    expect(await drain(takeBatch, { batchSize: 3, budget: new TimeBudget(0) })).toBe(3);
    expect(takeBatch).toHaveBeenCalledTimes(1);
  });
});

describe('byPage', () => {
  const rows = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));

  /** Ordered by id, as `byPage` asks of its reader. */
  const readAfter = (size: number) =>
    vi.fn(({ after, limit }: Page) => {
      expect(limit).toBe(size);

      return Promise.resolve(
        rows.filter(({ id }) => after === undefined || id > after).slice(0, limit),
      );
    });

  async function collect(pages: AsyncGenerator<{ id: string }[]>) {
    const seen: string[][] = [];

    for await (const page of pages) {
      seen.push(page.map(({ id }) => id));
    }

    return seen;
  }

  it('reads each row once, a page at a time, starting after the last', async () => {
    const read = readAfter(2);

    expect(await collect(byPage(read, { batchSize: 2, budget: ample() }))).toEqual([
      ['a', 'b'],
      ['c', 'd'],
      ['e'],
    ]);
    expect(read.mock.calls.map(([{ after }]) => after)).toEqual([undefined, 'b', 'd']);
  });

  it('asks once more after a full last page, and yields nothing for the empty answer', async () => {
    const read = readAfter(5);

    expect(await collect(byPage(read, { batchSize: 5, budget: ample() }))).toEqual([
      ['a', 'b', 'c', 'd', 'e'],
    ]);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('stops after the page that spent the budget', async () => {
    const read = readAfter(2);

    expect(await collect(byPage(read, { batchSize: 2, budget: new TimeBudget(0) }))).toEqual([
      ['a', 'b'],
    ]);
  });
});

describe('TimeBudget', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is spent once its time has passed, whatever the domain clock says', () => {
    vi.useFakeTimers({ toFake: ['performance'] });

    const budget = new TimeBudget(1_000);

    expect(budget.isSpent).toBe(false);
    vi.advanceTimersByTime(1_000);
    expect(budget.isSpent).toBe(true);
  });
});
