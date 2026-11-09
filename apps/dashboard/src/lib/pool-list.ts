/**
 * The capacity list's search, filter, sort and page.
 *
 * **These are applied here rather than by the API, and that is deliberate.** `GET .../pools` is
 * the event's whole set of shared limits, and two other pages need all of it at once: the
 * overview adds the pools up into its capacity headline, and the ticket board offers every pool
 * when a ticket is attached to one. A paged endpoint would have handed both of them page one and
 * made the overview's totals quietly wrong on the day an event had more pools than a page.
 *
 * So the read stays whole and the list is cut from it here. Nothing about the page gives that
 * away: the address carries the same parameters as every other list, the same `ListToolbar`,
 * `DataGrid` and `ListPagination` render it, and a link to page two is still a link to page two.
 *
 * What it costs is that the cut is as large as the event's own configuration, which is written by
 * hand, one pool per shared limit -- a site licence, a campsite, a car park. If that ever stops
 * being true, `listPoolsQuerySchema` is already the API's query: move these three functions into
 * `PoolsRepository`, and give the overview and the board a read of their own at the same time.
 *
 * `available` is why this is pleasant here and awkward there: it is `capacity - held - sold`, so
 * sorting or filtering on it in Postgres needs raw SQL or a generated column.
 */
import {
  pageQuerySchema,
  searchTextSchema,
  sortQuery,
  type Page,
  type PoolView,
} from '@mela/contracts';
import { z } from 'zod';

/** The columns a capacity list can be ordered by. `available` is the derived one. */
const POOL_SORTS = ['name', 'capacity', 'sold', 'held', 'available'] as const;

/** Whether anything is left. The one question a capacity list is opened to answer. */
export const POOL_STATES = ['available', 'soldout'] as const;

export const listPoolsQuerySchema = pageQuerySchema.extend({
  /** Matches the pool's name. */
  q: searchTextSchema,
  state: z.enum(POOL_STATES).optional(),
  ...sortQuery(POOL_SORTS, 'name', 'asc'),
});

export type ListPoolsQuery = z.infer<typeof listPoolsQuerySchema>;
export type PoolState = (typeof POOL_STATES)[number];

/** Every word has to appear in the name, so "camping field" finds "North camping field". */
function matchesWords(pool: PoolView, q: string | undefined): boolean {
  const words = q?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];
  const name = pool.name.toLowerCase();

  return words.every((word) => name.includes(word));
}

function matchesState(pool: PoolView, state: PoolState | undefined): boolean {
  if (state === undefined) {
    return true;
  }

  return state === 'soldout' ? pool.available <= 0 : pool.available > 0;
}

/** Ties need a stable order, or a pool can appear on two pages. Its name settles them. */
function compare(first: PoolView, second: PoolView, { sort, dir }: ListPoolsQuery): number {
  const byName = first.name.localeCompare(second.name, 'en-GB');
  const difference = sort === 'name' ? byName : first[sort] - second[sort];
  const ordered = dir === 'asc' ? difference : -difference;

  return ordered === 0 ? byName : ordered;
}

/** The whole set in, one page out, in the shape every other list in the dashboard is handed. */
export function slicePools(pools: readonly PoolView[], query: ListPoolsQuery): Page<PoolView> {
  const matching = pools
    .filter((pool) => matchesWords(pool, query.q) && matchesState(pool, query.state))
    .toSorted((first, second) => compare(first, second, query));
  const from = (query.page - 1) * query.pageSize;

  return {
    items: matching.slice(from, from + query.pageSize),
    page: query.page,
    pageSize: query.pageSize,
    total: matching.length,
  };
}
