import type { AccountOrder } from '../../shared/account-orders';

export type { AccountOrder } from '../../shared/account-orders';

/** An event stays "coming up" through its evening: six hours after it starts. */
const STILL_ON_MS = 6 * 60 * 60 * 1000;

/**
 * A buyer's orders as their Tickets tab reads them: what's coming up, soonest first, so tonight's
 * is the first thing a thumb reaches at the door; then what's past, most recent first. An order
 * with no date yet, such as a palace's function before its day is set, counts as coming up.
 */
export function groupOrders(
  orders: readonly AccountOrder[],
  now: number,
): { upcoming: AccountOrder[]; past: AccountOrder[] } {
  const startOf = ({ startsAt }: AccountOrder) =>
    startsAt === null ? Number.POSITIVE_INFINITY : new Date(startsAt).getTime();
  const upcoming = orders
    .filter((order) => startOf(order) + STILL_ON_MS >= now)
    .sort((a, b) => startOf(a) - startOf(b));
  const past = orders
    .filter((order) => startOf(order) + STILL_ON_MS < now)
    .sort((a, b) => startOf(b) - startOf(a));

  return { upcoming, past };
}
