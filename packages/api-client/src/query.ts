/**
 * The dashboard's half of the client: TanStack Query options for every read, and the map from a
 * live topic to the reads it makes stale.
 *
 * Its own entry point, not part of `.`, so the storefront and the door app — neither of which
 * caches anything — don't pull `@tanstack/react-query` into their import graph at all. The event
 * page has a byte budget (doc 11), and a dependency it never uses shouldn't be in reach of it.
 */
export * from './generated/@tanstack/react-query.gen.js';
export {
  EVERY_LIVE_OPERATION,
  LIVE_TOPIC_OPERATIONS,
  liveQueryIds,
  operationOf,
} from './live-queries.js';
