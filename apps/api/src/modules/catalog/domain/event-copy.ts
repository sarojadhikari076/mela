import type { TicketStatus } from '@mela/contracts';

export type CopyTicket = {
  id: string;
  status: TicketStatus;
  poolIds: string[];
  parentIds: string[];
  releaseAfterId: string | null;
  optionGroupIds: string[];
  imageId: string | null;
};

export type CopyPool = { id: string; isDedicated: boolean };

export type CopyGroup = { id: string; choices: { poolId: string | null }[] };

export function shiftDate(date: Date | null, byMs: number): Date | null {
  return date && new Date(date.getTime() + byMs);
}

/**
 * A ticket whose every link the copy drops, its parents or the ticket it was released after, goes
 * over as a draft (decision 802): with no parents an add-on would sell with any entry ticket, and
 * with no trigger a release would go on sale at once, both wider than the original.
 */
function copiedTicket<Ticket extends CopyTicket>(ticket: Ticket, liveIds: ReadonlySet<string>) {
  const parentIds = ticket.parentIds.filter((id) => liveIds.has(id));
  const releaseAfterId =
    ticket.releaseAfterId !== null && liveIds.has(ticket.releaseAfterId)
      ? ticket.releaseAfterId
      : null;
  const lostParents = ticket.parentIds.length > 0 && parentIds.length === 0;
  const lostTrigger = ticket.releaseAfterId !== null && releaseAfterId === null;

  return {
    ...ticket,
    parentIds,
    releaseAfterId,
    status: lostParents || lostTrigger ? ('DRAFT' as const) : ticket.status,
  };
}

/**
 * What carries over. Archived tickets stay behind, along with their private stock and any link to
 * them, so a copy never starts with something the organiser already retired.
 */
export function planCopy<Ticket extends CopyTicket>(
  tickets: readonly Ticket[],
  pools: readonly CopyPool[],
  groups: readonly CopyGroup[],
) {
  const live = tickets.filter(({ status }) => status !== 'ARCHIVED');
  const liveIds = new Set(live.map(({ id }) => id));
  const dedicated = new Set(pools.filter(({ isDedicated }) => isDedicated).map(({ id }) => id));
  const poolIds = new Set([
    ...pools.filter(({ isDedicated }) => !isDedicated).map(({ id }) => id),
    ...live.flatMap((ticket) => ticket.poolIds).filter((id) => dedicated.has(id)),
    ...groups
      .flatMap(({ choices }) => choices.map(({ poolId }) => poolId))
      .filter((id): id is string => id !== null && dedicated.has(id)),
  ]);

  return {
    poolIds,
    groupIds: groups.map(({ id }) => id),
    imageIds: live.flatMap(({ imageId }) => imageId ?? []),
    tickets: live.map((ticket) => copiedTicket(ticket, liveIds)),
  };
}
