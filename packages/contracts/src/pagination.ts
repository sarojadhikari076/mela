import { z } from 'zod';

export const PAGE_SIZES = [10, 25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const SEARCH_MAX_LENGTH = 100;

export const SORT_DIRECTIONS = ['asc', 'desc'] as const;

/**
 * Every query schema is strict (decision 551): a misspelt filter is a 400 and not a filter that was
 * dropped in silence, as `…/orders/export?evnetId=` once exported every event's orders.
 *
 * Every organiser table pages by number, because people jump to a page and read a total. A tenant's
 * lists are small enough for that to stay fast. Buyer-facing feeds keep cursors (doc 14, decision 150).
 */
export const pageQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  /**
   * The `nextCursor` of the page before this one (decision 569). A list that has one seeks past
   * that row instead of skipping every row before the page, so page 200 costs what page 2 does.
   * `page` still counts for display, and a list that doesn't make cursors ignores this.
   */
  after: z.string().max(400).optional(),
});

/** Free text from a search box. Every word must match, in any of the searched fields. */
export const searchTextSchema = z.string().trim().max(SEARCH_MAX_LENGTH).optional();

export function sortQuery<const Field extends string>(
  fields: readonly [Field, ...Field[]],
  sort: Field,
  dir: SortDirection,
) {
  return {
    sort: z.enum(fields).default(sort as never),
    dir: z.enum(SORT_DIRECTIONS).default(dir),
  };
}

export function pageSchema<Item extends z.ZodType>(item: Item) {
  return z.object({
    items: z.array(item),
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
    /** Send as `after` to get the next page by seeking. Left out on the last page, and by lists that skip. */
    nextCursor: z.string().optional(),
    /** `total` stopped counting at its cap and is a floor, shown as "10,000+". */
    isTotalCapped: z.boolean().optional(),
  });
}

export type SortDirection = (typeof SORT_DIRECTIONS)[number];
export type PageQuery = z.infer<typeof pageQuerySchema>;
export type Page<Item> = {
  items: Item[];
  page: number;
  pageSize: number;
  total: number;
  nextCursor?: string | undefined;
  isTotalCapped?: boolean | undefined;
};
