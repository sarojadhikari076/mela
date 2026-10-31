import { describe, expect, it } from 'vitest';

import { requiredOptionLimit } from './option-stock.js';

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
