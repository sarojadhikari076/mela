import type { TicketTypeInput } from '@mela/contracts';

/** Which pools a ticket draws on now: its own limit's, if it has one, and the shared ones. */
export type CurrentPools = {
  poolIds: readonly string[];
  ownPoolId: string | null;
  /** Every pool in the event that is some ticket's own limit. */
  dedicated: ReadonlySet<string>;
};

/** From the ticket's pool links and the event's pools, which of them is its own limit. */
export function currentPools(
  poolIds: readonly string[],
  stock: readonly { id: string; isDedicated: boolean }[],
): CurrentPools {
  const dedicated = new Set(stock.filter((pool) => pool.isDedicated).map(({ id }) => id));

  return { poolIds, ownPoolId: poolIds.find((id) => dedicated.has(id)) ?? null, dedicated };
}

/**
 * Whether an edit would have the ticket draw on other pools: gaining or losing a limit of its
 * own, or a different set of shared pools. Changing its own limit's capacity is not that. Once a
 * place has been counted against the ticket, this is refused (decision 628).
 */
export function drawsOnOtherPools(
  { poolIds, ownPoolId, dedicated }: CurrentPools,
  { ownCapacity, poolIds: next }: Pick<TicketTypeInput, 'ownCapacity' | 'poolIds'>,
): boolean {
  const shared = poolIds.filter((id) => !dedicated.has(id));

  return (
    (ownCapacity === null) !== (ownPoolId === null) ||
    shared.length !== next.length ||
    shared.some((id) => !next.includes(id))
  );
}
