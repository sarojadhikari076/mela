import type { Page, PageQuery } from '@ticketpulse/contracts';

export const pageWindow = ({ page, pageSize }: PageQuery) => ({
  skip: (page - 1) * pageSize,
  take: pageSize,
});

export function toPage<Item>(items: Item[], total: number, query: PageQuery): Page<Item> {
  return { items, total, page: query.page, pageSize: query.pageSize };
}

/** Every word must appear in at least one field, so "ada bristol" finds Ada in Bristol. */
export function everyWord(q: string | undefined, fields: readonly string[]) {
  const words = q?.split(/\s+/).filter(Boolean) ?? [];

  return words.map((word) => ({
    OR: fields.map((field) => ({ [field]: { contains: word, mode: 'insensitive' as const } })),
  }));
}
