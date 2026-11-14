import { describe, expect, it } from 'vitest';

import { drawsOnOtherPools } from './ticket-pools.js';

const own = { poolIds: ['own', 'site'], ownPoolId: 'own', dedicated: new Set(['own']) };

describe('drawsOnOtherPools', () => {
  it('lets a limit of its own change size, and nothing else move', () => {
    expect(drawsOnOtherPools(own, { ownCapacity: 300, poolIds: ['site'] })).toBe(false);
  });

  it('notices a limit gained or lost', () => {
    expect(drawsOnOtherPools(own, { ownCapacity: null, poolIds: ['site'] })).toBe(true);
    expect(
      drawsOnOtherPools(
        { poolIds: ['site'], ownPoolId: null, dedicated: new Set() },
        { ownCapacity: 100, poolIds: ['site'] },
      ),
    ).toBe(true);
  });

  it('notices a shared pool added, taken away or swapped', () => {
    expect(drawsOnOtherPools(own, { ownCapacity: 300, poolIds: ['site', 'field'] })).toBe(true);
    expect(drawsOnOtherPools(own, { ownCapacity: 300, poolIds: [] })).toBe(true);
    expect(drawsOnOtherPools(own, { ownCapacity: 300, poolIds: ['field'] })).toBe(true);
  });
});
