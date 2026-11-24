import type { Page, PageQuery } from '@mela/contracts';

export const pageWindow = ({ page, pageSize }: PageQuery) => ({
  skip: (page - 1) * pageSize,
  take: pageSize,
});

type PageExtras = { nextCursor?: string | undefined; isTotalCapped?: boolean | undefined };

export function toPage<Item>(
  items: Item[],
  total: number,
  query: PageQuery,
  { nextCursor, isTotalCapped }: PageExtras = {},
): Page<Item> {
  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    ...(nextCursor !== undefined && { nextCursor }),
    ...(isTotalCapped === true && { isTotalCapped }),
  };
}

type StatusGroup<Status extends string> = { status: Status; _count: { _all: number } };

/**
 * A list's tab counts from one `groupBy` on status, read under every filter but the status: each
 * status, nought for one with no rows, and `ALL`, the statuses the list shows when none is chosen.
 */
export function tabCounts<Status extends string>(
  statuses: readonly Status[],
  groups: readonly StatusGroup<Status>[],
  isInAll: (status: Status) => boolean = () => true,
): Record<Status | 'ALL', number> {
  const count = (status: Status) =>
    groups.find((group) => group.status === status)?._count._all ?? 0;
  // `fromEntries` types its keys as any string; they are exactly `statuses`.
  const each = Object.fromEntries(statuses.map((status) => [status, count(status)])) as Record<
    Status,
    number
  >;

  return {
    ...each,
    ALL: statuses.filter(isInAll).reduce((sum, status) => sum + count(status), 0),
  };
}

/** Every word must appear in at least one field, so "ada bristol" finds Ada in Bristol. */
export function everyWord(q: string | undefined, fields: readonly string[]) {
  const words = q?.split(/\s+/).filter(Boolean) ?? [];

  return words.map((word) => ({
    OR: fields.map((field) => ({ [field]: { contains: word, mode: 'insensitive' as const } })),
  }));
}
