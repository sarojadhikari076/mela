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
