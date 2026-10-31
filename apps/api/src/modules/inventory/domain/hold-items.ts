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
