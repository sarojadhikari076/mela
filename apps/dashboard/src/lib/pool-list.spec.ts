import type { PoolView } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { listPoolsQuerySchema, slicePools } from './pool-list';

function pool(name: string, capacity: number, sold = 0, held = 0): PoolView {
  return {
    id: name,
    name,
    capacity,
    sold,
    held,
    allocated: 0,
    available: capacity - sold - held,
    version: 1,
  };
}

const POOLS = [
  pool('North camping field', 500, 500),
  pool('Car park', 200, 40, 10),
  pool('Site licence', 5_000, 1_200),
  pool('South camping field', 300, 100),
];

const query = (overrides: Record<string, string> = {}) => listPoolsQuerySchema.parse(overrides);

describe('slicePools', () => {
  it('sorts by name and pages, keeping the total of everything that matched', () => {
    const first = slicePools(POOLS, query({ pageSize: '2' }));

    expect(first.items.map(({ name }) => name)).toEqual(['Car park', 'North camping field']);
    expect(first.total).toBe(4);

    const second = slicePools(POOLS, query({ pageSize: '2', page: '2' }));

    expect(second.items.map(({ name }) => name)).toEqual(['Site licence', 'South camping field']);
  });

  it('searches the name by word, in any order and any case', () => {
    expect(slicePools(POOLS, query({ q: 'field camping' })).items).toHaveLength(2);
    expect(slicePools(POOLS, query({ q: 'CAR' })).items.map(({ name }) => name)).toEqual([
      'Car park',
    ]);
    expect(slicePools(POOLS, query({ q: 'nothing here' })).total).toBe(0);
  });

  it('separates what is left from what is gone, counting holds as taken', () => {
    expect(slicePools(POOLS, query({ state: 'soldout' })).items.map(({ name }) => name)).toEqual([
      'North camping field',
    ]);
    expect(slicePools(POOLS, query({ state: 'available' })).total).toBe(3);
  });

  it('sorts by a figure the API does not hold, in both directions', () => {
    expect(
      slicePools(POOLS, query({ sort: 'available', dir: 'asc' })).items.map(
        ({ available }) => available,
      ),
    ).toEqual([0, 150, 200, 3_800]);
    expect(
      slicePools(POOLS, query({ sort: 'available', dir: 'desc' })).items.map(
        ({ available }) => available,
      ),
    ).toEqual([3_800, 200, 150, 0]);
  });

  it('settles a tie by name, so a pool cannot appear on two pages', () => {
    const tied = [pool('Second', 10), pool('First', 10)];
    const sorted = slicePools(tied, query({ sort: 'capacity', dir: 'desc' }));

    expect(sorted.items.map(({ name }) => name)).toEqual(['First', 'Second']);
  });

  it('falls back to the first page when the address asks for one past the end', () => {
    const past = slicePools(POOLS, query({ page: '9' }));

    expect(past.items).toEqual([]);
    expect(past.total).toBe(4);
  });
});
