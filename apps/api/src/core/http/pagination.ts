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

/** Every word must appear in at least one field, so "ada bristol" finds Ada in Bristol. */
export function everyWord(q: string | undefined, fields: readonly string[]) {
  const words = q?.split(/\s+/).filter(Boolean) ?? [];

  return words.map((word) => ({
    OR: fields.map((field) => ({ [field]: { contains: word, mode: 'insensitive' as const } })),
  }));
}
