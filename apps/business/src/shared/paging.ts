/** How many rows a list reads at a time as it's scrolled, as the dashboard's tables page. */
export const PAGE_SIZE = 30;

/** A page of a list, which says how many there are in all. */
type Counted = { total: number };

/** The page after these, while there are more. */
export const nextPage = (last: Counted, pages: readonly unknown[]) =>
  pages.length * PAGE_SIZE < last.total ? pages.length + 1 : undefined;

/** What a list's first page says about how long the list is (decision 1082). */
export type ListTotal = Counted & { isTotalCapped?: boolean | undefined };

/**
 * The arguments a list's count message takes: how many, and whether that is only the API's cap
 * ("10,000+"), so one message says both ways with a `select` on `capped`.
 */
export const countArgs = ({ total, isTotalCapped }: ListTotal) => ({
  count: total,
  capped: isTotalCapped === true ? 'yes' : 'no',
});
