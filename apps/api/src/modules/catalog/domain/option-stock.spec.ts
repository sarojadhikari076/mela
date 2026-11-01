import { describe, expect, it } from 'vitest';

import { cheapestRequiredChange, requiredOptionLimit } from './option-stock.js';

const available = new Map([
  ['small', 2],
  ['medium', 3],
  ['gone', 0],
]);
const lookup = (poolId: string) => available.get(poolId) ?? 0;

const group = (poolIds: (string | null)[], isRequired = true) => ({
  isRequired,
  choices: poolIds.map((poolId) => ({ poolId })),
});

describe('requiredOptionLimit', () => {
  it('has no limit without groups', () => {
    expect(requiredOptionLimit([], lookup)).toBeNull();
  });

  it('adds up the choices a buyer could still make', () => {
    expect(requiredOptionLimit([group(['small', 'medium'])], lookup)).toBe(5);
  });

  it('reaches zero when every choice has gone', () => {
    expect(requiredOptionLimit([group(['gone'])], lookup)).toBe(0);
  });

  it('ignores optional groups, which a buyer can skip', () => {
    expect(requiredOptionLimit([group(['gone'], false)], lookup)).toBeNull();
  });

  it('ignores a group with an unlimited choice', () => {
    expect(requiredOptionLimit([group(['gone', null])], lookup)).toBeNull();
  });

  it('ignores a text question, which has no choices to run out of', () => {
    expect(requiredOptionLimit([group([])], lookup)).toBeNull();
  });

  it('uses the tightest of several groups', () => {
    expect(requiredOptionLimit([group(['small', 'medium']), group(['small'])], lookup)).toBe(2);
  });
});

describe('cheapestRequiredChange', () => {
  const stock: Record<string, number> = { free: 0, paid: 5 };
  const available = (poolId: string) => stock[poolId] ?? 0;
  const group = (choices: { poolId: string | null; priceChangeMinor: number }[]) => ({
    isRequired: true,
    scope: 'PER_ITEM' as const,
    choices,
  });

  it('moves up when the free choice sells out', () => {
    const groups = [
      group([
        { poolId: 'free', priceChangeMinor: 0 },
        { poolId: 'paid', priceChangeMinor: 300 },
      ]),
    ];

    expect(cheapestRequiredChange(groups, available)).toBe(300);
  });

  it('adds nothing while a free choice is left', () => {
    const groups = [
      group([
        { poolId: null, priceChangeMinor: 0 },
        { poolId: 'paid', priceChangeMinor: 300 },
      ]),
    ];

    expect(cheapestRequiredChange(groups, available)).toBe(0);
  });

  it('adds up across required groups', () => {
    const paid = group([{ poolId: 'paid', priceChangeMinor: 200 }]);

    expect(cheapestRequiredChange([paid, paid], available)).toBe(400);
  });

  it('ignores optional groups, per-order groups and groups with nothing left', () => {
    const paid = [{ poolId: 'paid', priceChangeMinor: 200 }];

    expect(
      cheapestRequiredChange(
        [
          { isRequired: false, scope: 'PER_ITEM', choices: paid },
          { isRequired: true, scope: 'PER_ORDER', choices: paid },
          group([{ poolId: 'free', priceChangeMinor: 900 }]),
        ],
        available,
      ),
    ).toBe(0);
  });
});
