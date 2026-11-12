export type HoldItem = { poolId: string; quantity: number };

/**
 * Adds up repeated pools and sorts by id. Every checkout then locks pools in the same order, so
 * two checkouts can't each hold what the other is waiting for.
 */
export function normalizeHoldItems(items: readonly HoldItem[]): HoldItem[] {
  if (items.length === 0) {
    throw new RangeError('A hold needs at least one item');
  }

  const quantities = new Map<string, number>();

  for (const { poolId, quantity } of items) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new RangeError(`A hold quantity must be a whole number above zero, got ${quantity}`);
    }

    quantities.set(poolId, (quantities.get(poolId) ?? 0) + quantity);
  }

  return [...quantities]
    .map(([poolId, quantity]) => ({ poolId, quantity }))
    .sort((a, b) => (a.poolId < b.poolId ? -1 : 1));
}

/** A box office sale's places in one pool, from a seller's allocation or from open stock. */
export type DoorSaleItem = HoldItem & { fromAllocation: boolean };

/** One pool's share of a box office sale: places from open stock, and from allocations. */
export type DoorPoolSale = { poolId: string; open: number; allocated: number };

/**
 * A box office sale's places per pool, in the pool id order every hold takes (decision 457), so a
 * sale and a checkout can't each hold a pool the other is waiting for.
 */
export function normalizeDoorSaleItems(items: readonly DoorSaleItem[]): DoorPoolSale[] {
  const allocated = new Map<string, number>();

  for (const { poolId, quantity, fromAllocation } of items) {
    if (fromAllocation) {
      allocated.set(poolId, (allocated.get(poolId) ?? 0) + quantity);
    }
  }

  return normalizeHoldItems(items).map(({ poolId, quantity }) => {
    const fromAllocations = allocated.get(poolId) ?? 0;

    return { poolId, open: quantity - fromAllocations, allocated: fromAllocations };
  });
}

/** A change to what is set aside on one pool: up takes places, down hands them back. */
export type PoolChange = { poolId: string; change: number };

/**
 * Changes to several allocations at once, netted per pool, without the pools that end unchanged,
 * and in the pool id order every hold takes (decision 459).
 */
export function normalizePoolChanges(items: readonly PoolChange[]): PoolChange[] {
  const changes = new Map<string, number>();

  for (const { poolId, change } of items) {
    if (!Number.isSafeInteger(change)) {
      throw new RangeError(`A pool change must be a whole number, got ${change}`);
    }

    changes.set(poolId, (changes.get(poolId) ?? 0) + change);
  }

  return [...changes]
    .filter(([, change]) => change !== 0)
    .map(([poolId, change]) => ({ poolId, change }))
    .sort((a, b) => (a.poolId < b.poolId ? -1 : 1));
}
