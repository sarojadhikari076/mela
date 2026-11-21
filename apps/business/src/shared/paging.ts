/** How many rows a list reads at a time as it's scrolled, as the dashboard's tables page. */
export const PAGE_SIZE = 30;

/** A page of a list, which says how many there are in all. */
type Counted = { total: number };

/** The page after these, while there are more. */
export const nextPage = (last: Counted, pages: readonly unknown[]) =>
  pages.length * PAGE_SIZE < last.total ? pages.length + 1 : undefined;
