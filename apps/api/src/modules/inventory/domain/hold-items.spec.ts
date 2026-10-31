import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { normalizeHoldItems } from './hold-items.js';

const item = fc.record({
  poolId: fc.constantFrom('a', 'b', 'c', 'd'),
  quantity: fc.integer({ min: 1, max: 20 }),
});

describe('normalizeHoldItems', () => {
  it('adds up repeated pools', () => {
    expect(
      normalizeHoldItems([
        { poolId: 'a', quantity: 1 },
        { poolId: 'a', quantity: 2 },
      ]),
    ).toEqual([{ poolId: 'a', quantity: 3 }]);
  });

  it.each([[0], [-1], [1.5], [Number.NaN]])('refuses a quantity of %d', (quantity) => {
    expect(() => normalizeHoldItems([{ poolId: 'a', quantity }])).toThrow(RangeError);
  });

  it('refuses an empty basket', () => {
    expect(() => normalizeHoldItems([])).toThrow(RangeError);
  });

  it('gives the same order for any basket, so two checkouts cannot deadlock', () => {
    fc.assert(
      fc.property(fc.array(item, { minLength: 1 }), (items) => {
        const forward = normalizeHoldItems(items);
        const backward = normalizeHoldItems([...items].reverse());

        expect(backward).toEqual(forward);
        expect(forward.map(({ poolId }) => poolId)).toEqual(
          forward.map(({ poolId }) => poolId).sort(),
        );
      }),
    );
  });

  it('never changes the total', () => {
    fc.assert(
      fc.property(fc.array(item, { minLength: 1 }), (items) => {
        const total = (list: { quantity: number }[]) =>
          list.reduce((sum, { quantity }) => sum + quantity, 0);

        expect(total(normalizeHoldItems(items))).toBe(total(items));
      }),
    );
  });
});
