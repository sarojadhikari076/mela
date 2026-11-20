import type { Prisma } from '@mela/db';

/** The plain client, a transaction, or the tenant client's: anything that can count events. */
type CountArgs = { where: Prisma.EventWhereInput };
type Counter = { event: { count: (args: CountArgs) => Promise<number> } };

/**
 * Every event the organisation has, in any state: what `eventsTotal` limits (decision 496). A
 * palace family's function is not one: its booking made it, and nothing is sold (decision 936).
 */
export function countEvents(client: Counter, organizationId: string): Promise<number> {
  return client.event.count({ where: { organizationId, isFunction: false } });
}

/** Published and not over: what `eventsLive` limits, a family's function aside (decision 936). */
export function countLiveEvents(
  client: Counter,
  organizationId: string,
  now: Date,
): Promise<number> {
  return client.event.count({
    where: {
      organizationId,
      isFunction: false,
      status: 'PUBLISHED',
      occurrences: { some: { endsAt: { gt: now } } },
    },
  });
}
