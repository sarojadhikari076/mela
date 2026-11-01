type StockedGroup = { isRequired: boolean; choices: { poolId: string | null }[] };

/**
 * How many of a ticket its required options still allow, or null when they don't limit it. A buyer
 * can't finish a required group whose stocked choices have all gone, so showing the ticket as on
 * sale wouldn't be true. Choices can be shared between tickets, so this is an upper limit.
 */
export function requiredOptionLimit(
  groups: readonly StockedGroup[],
  available: (poolId: string) => number,
): number | null {
  const limits = groups.flatMap(({ isRequired, choices }) => {
    const poolIds = choices.flatMap(({ poolId }) => poolId ?? []);

    // A text question has no choices, and one unlimited choice means it can't run out.
    if (!isRequired || choices.length === 0 || poolIds.length < choices.length) {
      return [];
    }

    return [poolIds.reduce((total, poolId) => total + available(poolId), 0)];
  });

  return limits.length === 0 ? null : Math.min(...limits);
}

type PricedGroup = {
  isRequired: boolean;
  scope: 'PER_ITEM' | 'PER_ORDER';
  choices: { poolId: string | null; priceChangeMinor: number }[];
};

/**
 * The least a buyer must add to a ticket for its required options, among choices still in stock.
 * Headlines include it, so they stay true once a free choice sells out (doc 16). A group with
 * nothing left adds nothing, because `requiredOptionLimit` has already made the ticket sold out.
 */
export function cheapestRequiredChange(
  groups: readonly PricedGroup[],
  available: (poolId: string) => number,
): number {
  return groups.reduce((total, { isRequired, scope, choices }) => {
    const changes = choices
      .filter(({ poolId }) => poolId === null || available(poolId) > 0)
      .map(({ priceChangeMinor }) => priceChangeMinor);

    return isRequired && scope === 'PER_ITEM' && changes.length > 0
      ? total + Math.min(...changes)
      : total;
  }, 0);
}
