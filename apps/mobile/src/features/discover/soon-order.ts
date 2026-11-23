import type { AccountOrder } from '../../shared/account-orders';

const HOUR = 60 * 60 * 1000;

/** How far ahead an event counts as today's, and how long after it starts it still does. */
const AHEAD = 24 * HOUR;
const SINCE = 6 * HOUR;

/**
 * The buyer's next event if it's today or under way (decision 1038): starting within a day, or
 * started less than six hours ago, the soonest first. Only paid orders, since a refunded or void
 * one opens no door.
 */
export function soonOrder(orders: readonly AccountOrder[], now: number): AccountOrder | null {
  return (
    orders
      .filter(({ status, startsAt }) => {
        if (status !== 'PAID' || startsAt === null) {
          return false;
        }

        const start = new Date(startsAt).getTime();

        return start <= now + AHEAD && start >= now - SINCE;
      })
      .sort((a, b) => (a.startsAt ?? '').localeCompare(b.startsAt ?? ''))[0] ?? null
  );
}
