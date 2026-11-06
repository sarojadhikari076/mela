import { LIVE_TOPICS, type LiveTopic } from '@ticketpulse/contracts';

/**
 * Which cached reads a live signal makes stale.
 *
 * The generated query key is `[{ _id, baseUrl, path, query }]`, where `_id` is the operation's
 * name. It carries no hierarchy, so there is no prefix to invalidate by: a key for one order and
 * a key for the list of orders share nothing. This map is what stands in for that hierarchy, and
 * `liveQueryIds` turns a batch of signals into the set of operations to drop.
 *
 * `ability.spec.ts`'s sibling, `live-queries.spec.ts`, checks every name here against
 * `openapi.json`, so renaming a route breaks the map loudly rather than quietly stopping a screen
 * from updating.
 */
export const LIVE_TOPIC_OPERATIONS: Record<LiveTopic, readonly string[]> = {
  orders: [
    'guestsControllerList',
    'ordersControllerAttendees',
    'ordersControllerAudience',
    'ordersControllerEventSales',
    'ordersControllerEventTrend',
    'ordersControllerFind',
    'ordersControllerList',
    'ordersControllerListAll',
    'ordersControllerSales',
    'ordersControllerSalesByEvent',
    'ordersControllerSensitiveAnswers',
    'ordersControllerTicketSales',
    'ordersControllerTrend',
    'orderTicketsControllerFind',
  ],
  refunds: [
    'ordersControllerFind',
    'ordersControllerList',
    'ordersControllerListAll',
    'ordersControllerSales',
    'ordersControllerEventSales',
    'refundRunsControllerReport',
    'refundRunsControllerView',
  ],
  inventory: ['poolsControllerList', 'ordersControllerTicketSales', 'ticketTypesControllerList'],
  checkin: [
    'checkinControllerManifest',
    'checkinControllerSearch',
    'checkinControllerStats',
    'doorControllerListGates',
    'doorControllerListStaff',
    'ordersControllerAttendees',
  ],
  events: [
    'attentionControllerList',
    'eventLifecycleControllerReadiness',
    'eventsControllerFind',
    'eventsControllerList',
  ],
  issues: [
    'attentionControllerList',
    'issuesControllerAssignees',
    'issuesControllerCounts',
    'issuesControllerFind',
    'issuesControllerList',
  ],
};

/** Every operation a live topic can make stale. Used when signals may have been missed. */
export const EVERY_LIVE_OPERATION: ReadonlySet<string> = new Set(
  LIVE_TOPICS.flatMap((topic) => LIVE_TOPIC_OPERATIONS[topic]),
);

export function liveQueryIds(topics: readonly LiveTopic[]): ReadonlySet<string> {
  return new Set(topics.flatMap((topic) => LIVE_TOPIC_OPERATIONS[topic]));
}

/** The `_id` on a generated query key, or null for a key this app wrote itself. */
export function operationOf(queryKey: readonly unknown[]): string | null {
  const [first] = queryKey;
  const id = (first as { _id?: unknown } | undefined)?._id;

  return typeof id === 'string' ? id : null;
}
