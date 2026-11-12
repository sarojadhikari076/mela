import type { Page, PageQuery } from '@mela/contracts';

/**
 * Keyset paging for an organiser's long lists (decision 569). A page is found by seeking past the
 * last row of the one before, on the columns the list is sorted by, instead of reading and
 * discarding every row up to it: page 200 of 50,000 orders costs one page, not 10,000 rows.
 *
 * The `page` number stays in the query and in every address, because people jump to a page and
 * read "26–50 of 1,240". Next sends the cursor and is cheap; a jump by number has no cursor and
 * still skips, as it always did.
 */

/** Past this many matching rows a total is a floor ("10,000+"), not a count. */
export const TOTAL_CAP = 10_000;

export type KeysetColumn = {
  /** The column's name on the model. */
  field: string;
  dir: 'asc' | 'desc';
  /** How the value is read back from a cursor: a date, or text or a number as it was. */
  kind: 'date' | 'text' | 'number';
};

type CursorValue = string | number;
type Row = Record<string, unknown>;

const toBase64Url = (text: string) => Buffer.from(text, 'utf8').toString('base64url');

/** What a row's sort columns were, as an opaque string the browser hands straight back. */
export function encodeCursor(row: Row, columns: readonly KeysetColumn[]): string {
  const values = columns.map(({ field, kind }) => {
    const value = row[field];

    return kind === 'date' && value instanceof Date ? value.toISOString() : (value as CursorValue);
  });

  return toBase64Url(JSON.stringify(values));
}

function isCursorValue(value: unknown): value is CursorValue {
  return typeof value === 'string' || typeof value === 'number';
}

/** The values behind a cursor, or null when it is not one this list could have made. */
function decodeCursor(cursor: string, columns: readonly KeysetColumn[]): CursorValue[] | null {
  try {
    const values: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));

    if (
      !Array.isArray(values) ||
      values.length !== columns.length ||
      !values.every(isCursorValue)
    ) {
      return null;
    }

    const readable = columns.every(({ kind }, index) =>
      kind === 'date' ? !Number.isNaN(Date.parse(String(values[index]))) : true,
    );

    return readable ? values : null;
  } catch {
    return null;
  }
}

/**
 * "Strictly after this row" for a sort on several columns, all in one direction: `a > x`, or `a = x`
 * and `b > y`, and so on. Written out as nested `OR`s, which Prisma takes and Postgres plans as a
 * range on the index that already carries these columns.
 */
function afterRow(columns: readonly KeysetColumn[], values: readonly CursorValue[]): object {
  return {
    OR: columns.map((column, index) => {
      const earlier = columns
        .slice(0, index)
        .map(({ field, kind }, at) => ({ [field]: valueOf(kind, values[at]) }));
      const compare = column.dir === 'asc' ? 'gt' : 'lt';

      return {
        AND: [...earlier, { [column.field]: { [compare]: valueOf(column.kind, values[index]) } }],
      };
    }),
  };
}

const valueOf = (kind: KeysetColumn['kind'], value: CursorValue | undefined) =>
  kind === 'date' ? new Date(String(value)) : value;

/** What a repository adds to its `findMany`: a where to AND in, and how many rows to skip. */
export type PageSeek = { where: object | undefined; skip: number; take: number };

/**
 * The window for one page. With a usable `after` it seeks past that row and skips nothing;
 * without one, or with one that isn't this list's, it skips by page number as before, so a
 * hand-edited address still opens a page.
 */
export function seekPage(
  { page, pageSize, after }: Pick<PageQuery, 'page' | 'pageSize' | 'after'>,
  columns: readonly KeysetColumn[],
): PageSeek {
  const values = after === undefined ? null : decodeCursor(after, columns);

  return values
    ? { where: afterRow(columns, values), skip: 0, take: pageSize }
    : { where: undefined, skip: (page - 1) * pageSize, take: pageSize };
}

/** The cursor for the page after this one, or none when this one was not full. */
export function nextCursorOf(
  rows: readonly Row[],
  pageSize: number,
  columns: readonly KeysetColumn[],
): string | undefined {
  const last = rows.at(-1);

  return last !== undefined && rows.length === pageSize ? encodeCursor(last, columns) : undefined;
}

/** A count that stops at the cap, so a huge list is not counted row by row on every page. */
export function cappedTotal(counted: number): { total: number; isTotalCapped: boolean } {
  return { total: Math.min(counted, TOTAL_CAP), isTotalCapped: counted > TOTAL_CAP };
}

/** The usual order of a list made of time-ordered ids: newest first. */
export const NEWEST_FIRST: readonly KeysetColumn[] = [{ field: 'id', dir: 'desc', kind: 'text' }];

/** `where`, narrowed to the rows after the cursor when there is one. */
export function withSeek<Where extends object>(where: Where, seek: PageSeek): Where {
  return seek.where ? ({ AND: [where, seek.where] } as Where) : where;
}

/**
 * A page of `items`, made from the `rows` they came from and the count read beside them (up to
 * the cap and one past it). The cursor is the last row's, so a list needs only its columns.
 */
export function keysetPage<Item>(
  items: Item[],
  rows: readonly Row[],
  counted: number,
  query: PageQuery,
  columns: readonly KeysetColumn[],
): Page<Item> {
  const { total, isTotalCapped } = cappedTotal(counted);
  const nextCursor = nextCursorOf(rows, query.pageSize, columns);

  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    ...(nextCursor !== undefined && { nextCursor }),
    ...(isTotalCapped && { isTotalCapped }),
  };
}
