import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { normalizeDoorSaleItems, normalizeHoldItems, normalizePoolChanges } from './hold-items.js';

const itemFields = {
  poolId: fc.constantFrom('a', 'b', 'c', 'd'),
  quantity: fc.integer({ min: 1, max: 20 }),
};
const item = fc.record(itemFields);
const doorItem = fc.record({ ...itemFields, fromAllocation: fc.boolean() });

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

describe('normalizeDoorSaleItems', () => {
  it('splits each pool between open stock and allocations, in pool id order', () => {
    expect(
      normalizeDoorSaleItems([
        { poolId: 'b', quantity: 2, fromAllocation: true },
        { poolId: 'a', quantity: 1, fromAllocation: false },
        { poolId: 'b', quantity: 3, fromAllocation: false },
      ]),
    ).toEqual([
      { poolId: 'a', open: 1, allocated: 0 },
      { poolId: 'b', open: 3, allocated: 2 },
    ]);
  });

  it('keeps every place, and takes pools in the order a hold does', () => {
    fc.assert(
      fc.property(fc.array(doorItem, { minLength: 1 }), (items) => {
        const pools = normalizeDoorSaleItems(items);

        expect(pools.map(({ poolId }) => poolId)).toEqual(
          normalizeHoldItems(items).map(({ poolId }) => poolId),
        );
        expect(pools.reduce((sum, { open, allocated }) => sum + open + allocated, 0)).toBe(
          items.reduce((sum, { quantity }) => sum + quantity, 0),
        );
      }),
    );
  });
});

describe('normalizePoolChanges', () => {
  it('nets each pool, drops the ones that end unchanged, and sorts by id', () => {
    expect(
      normalizePoolChanges([
        { poolId: 'c', change: 2 },
        { poolId: 'a', change: -3 },
        { poolId: 'b', change: 4 },
        { poolId: 'b', change: -4 },
        { poolId: 'a', change: 1 },
      ]),
    ).toEqual([
      { poolId: 'a', change: -2 },
      { poolId: 'c', change: 2 },
    ]);
  });

  it('refuses a change that is not a whole number', () => {
    expect(() => normalizePoolChanges([{ poolId: 'a', change: 1.5 }])).toThrow(RangeError);
  });
});
