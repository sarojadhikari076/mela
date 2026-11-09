'use client';

import { Skeleton, Table, type SortDescriptor } from '@heroui/react';
import type { Page } from '@mela/contracts';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { ListPagination } from './list-pagination';
import { useList } from './list-scope';

/**
 * How much room a column needs before it earns its place -- measured against **the table's own
 * width**, not the window's.
 *
 * The window was the wrong ruler, and the arithmetic says why. The table sits in the shell, so its
 * width is the window less the sidebar (`w-60`, 240px, and only from `lg`) and the page's padding
 * (`p-4`, then `lg:p-6`):
 *
 * | Window | Sidebar | The table gets |
 * |--------|---------|----------------|
 * | 768    | none    | 736px          |
 * | 1024   | 240px   | 736px          |
 * | 1024   | collapsed | 920px        |
 * | 1440   | 240px   | 1152px         |
 *
 * At 768 and at 1024 the table is **the same 736px**, because the sidebar arrives at exactly the
 * width that was meant to pay for more columns. So `lg:table-cell` revealed a column into a space
 * that had not grown by one pixel -- that is the cramping, and it was worst on a laptop. The other
 * half of it: collapsing the sidebar hands the table 184px back and no window breakpoint notices,
 * so the room appears and nothing uses it.
 *
 * A container query asks the table instead, which is the thing that actually has the space.
 *
 * The numbers are Material 3's window size classes -- compact under 600, medium to 839, expanded
 * to 1199, large above -- and they are the right numbers precisely because Material defines them
 * against *the window an app has been given* rather than the device it is on, which is the same
 * correction this makes. A phone and a laptop whose sidebar is open are both handed 736px, and
 * neither should pretend otherwise. The useful consequence: collapsing the sidebar now moves the
 * table a whole class, from medium to expanded, so the 184px it hands back buys a column.
 *
 * Doc 04 carries the rule; the short version is that the page skeleton is still media queries and
 * what fills a cell of it is not.
 */
const FROM = {
  /** Medium and up. The first tier a tablet, or a laptop with the sidebar out, can afford. */
  roomy: 'hidden @min-[600px]/grid:table-cell',
  /** Expanded and up: a wide window, or 1024px with the sidebar collapsed. */
  wide: 'hidden @min-[840px]/grid:table-cell',
  /** Large and up. There is room for everything and the row can be read across. */
  widest: 'hidden @min-[1200px]/grid:table-cell',
};

/**
 * Compact: the table stops being a table. Three columns in 358px is not a table, it is a table's
 * remains, and it is where `break-all` was shredding addresses to keep the columns alive.
 */
const AS_TABLE = 'hidden @min-[600px]/grid:grid';
const AS_CARDS = '@min-[600px]/grid:hidden';

export type DataColumn<Row> = {
  /** The address's `sort` value, when the column sorts. */
  id: string;
  header: string;
  /** Read out and hidden from view, for a column of buttons. */
  isHeaderHidden?: boolean;
  cell: (row: Row) => ReactNode;
  align?: 'start' | 'end';
  isRowHeader?: boolean;
  allowsSorting?: boolean;
  from?: keyof typeof FROM;
  /**
   * What this column becomes once the table is a list of cards. Worked out from the column itself
   * unless it's said here: the row header is the card's `title`, an `end`-aligned column is the
   * figure that sits opposite it, and everything else is a labelled line underneath. `omit` is for
   * a column that only repeats something the card already shows.
   */
  card?: 'title' | 'trailing' | 'line' | 'omit';
};

/** The row header names the row, a figure sits opposite it, and the rest are lines under both. */
function cardRole<Row>(column: DataColumn<Row>): NonNullable<DataColumn<Row>['card']> {
  if (column.card) {
    return column.card;
  }

  if (column.isRowHeader) {
    return 'title';
  }

  return column.align === 'end' || column.isHeaderHidden ? 'trailing' : 'line';
}

const alignment = (align: DataColumn<never>['align']) => (align === 'end' ? 'text-end' : '');

function classes<Row>({ align, from }: DataColumn<Row>) {
  return `${alignment(align)} ${from ? FROM[from] : ''}`.trim();
}

/** Opaque, so rows scrolling underneath don't show through the header. */
const STICKY_HEADER = 'sticky top-0 z-10 bg-surface-secondary';

export type DataCardsProps<Row> = {
  label: string;
  columns: readonly DataColumn<Row>[];
  rows: readonly Row[];
  getRowId: (row: Row) => string;
  open?: (row: Row) => void;
  empty: ReactNode;
};

/**
 * The same rows, once the table is too narrow to be one. Not a fallback and not less information:
 * a card has vertical room where a column has none, so it carries **every** field, including the
 * ones a wide table only shows at `widest`. A phone stops being the place that knows least.
 *
 * Each card reads as the row does -- what it is, the figure that matters opposite it, and the rest
 * labelled underneath -- so moving between a phone and a desk is the same screen at two sizes
 * rather than two screens.
 */
function DataCards<Row>({ label, columns, rows, getRowId, open, empty }: DataCardsProps<Row>) {
  if (rows.length === 0) {
    return empty;
  }

  const title = columns.find((column) => cardRole(column) === 'title');
  const trailing = columns.filter((column) => cardRole(column) === 'trailing');
  const lines = columns.filter((column) => cardRole(column) === 'line');

  return (
    <ul aria-label={label} className="flex flex-col gap-2 p-2">
      {rows.map((row) => {
        const card = (
          <>
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0 flex-1 font-medium">{title?.cell(row)}</span>
              {trailing.length > 0 && (
                <span className="flex shrink-0 items-center gap-2 text-end">
                  {trailing.map((column) => (
                    <span key={column.id}>{column.cell(row)}</span>
                  ))}
                </span>
              )}
            </span>
            {lines.length > 0 && (
              <span className="flex flex-col gap-1">
                {lines.map((column) => (
                  <span key={column.id} className="flex items-baseline justify-between gap-3">
                    <span className="shrink-0 text-xs text-muted">{column.header}</span>
                    <span className="min-w-0 text-end text-sm">{column.cell(row)}</span>
                  </span>
                ))}
              </span>
            )}
          </>
        );

        return (
          <li key={getRowId(row)}>
            {open ? (
              // A card is one target, so the whole of it opens the row rather than a link inside
              // it that a thumb has to find. 44px is doc 04's floor and a card clears it easily.
              <button
                className="flex w-full flex-col gap-2 rounded-xl bg-default/40 p-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-focus"
                type="button"
                onClick={() => {
                  open(row);
                }}
              >
                {card}
              </button>
            ) : (
              <span className="flex w-full flex-col gap-2 rounded-xl bg-default/40 p-3">{card}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The one table in the dashboard, shaped after HeroUI Pro's Data Grid on free HeroUI parts. The
 * server sorts and pages, so this only says what was asked for (doc 14, decision 151). Inside a
 * `ListPage` it fills the height left over: rows scroll under a fixed header, and the footer stays
 * in view on the table's own surface.
 */
export type DataGridProps<Row> = {
  label: string;
  columns: readonly DataColumn<Row>[];
  page: Page<Row>;
  getRowId: (row: Row) => string;
  /** Makes the whole row open this. The row header should still hold a real link. */
  rowHref?: (row: Row) => string;
  /** The same, for a row that opens something on this page, such as a drawer. */
  onRowAction?: (row: Row) => void;
  defaultSort?: { column: string; direction: 'asc' | 'desc' };
  empty: ReactNode;
};

export function DataGrid<Row>({
  label,
  columns,
  page,
  getRowId,
  rowHref,
  onRowAction,
  defaultSort,
  empty,
}: DataGridProps<Row>) {
  const router = useRouter();
  const { params, isPending, change } = useList();
  const sorted = params.get('sort') ?? defaultSort?.column;
  const direction = params.get('dir') ?? defaultSort?.direction;
  const sortDescriptor: SortDescriptor | undefined = sorted
    ? { column: sorted, direction: direction === 'asc' ? 'ascending' : 'descending' }
    : undefined;

  const open =
    onRowAction ??
    (rowHref
      ? (row: Row) => {
          router.push(rowHref(row) as Route);
        }
      : undefined);

  return (
    // `@container/grid` is what every column tier above is measured against, and it is named so a
    // card or a drawer nested inside a cell can have a container of its own without stealing this
    // one. Both shapes are rendered and one is `display: none`, which keeps the swap in CSS: there
    // is no width to measure in JavaScript, so nothing flashes on hydration and nothing is wrong
    // for a frame. `hidden` takes the other shape out of the accessibility tree with it, so a
    // screen reader is never read both.
    <Table
      className={`@container/grid min-h-96 flex-1 grid-rows-[minmax(0,1fr)_auto] transition-opacity duration-(--duration-base) ease-move motion-reduce:transition-none ${isPending ? 'opacity-60' : ''}`}
    >
      <div className={`${AS_CARDS} min-h-0 overflow-auto overscroll-contain`}>
        <DataCards
          columns={columns}
          empty={empty}
          getRowId={getRowId}
          label={label}
          open={open}
          rows={page.items}
        />
      </div>
      <Table.ScrollContainer className={`${AS_TABLE} min-h-0 overflow-auto overscroll-contain`}>
        <Table.Content
          aria-busy={isPending}
          aria-label={label}
          sortDescriptor={sortDescriptor}
          onSortChange={({ column, direction: next }) => {
            change({ sort: String(column), dir: next === 'ascending' ? 'asc' : 'desc' });
          }}
        >
          <Table.Header>
            {columns.map((column) => (
              <Table.Column
                key={column.id}
                allowsSorting={column.allowsSorting ?? false}
                className={`${STICKY_HEADER} ${classes(column)}`}
                id={column.id}
                isRowHeader={column.isRowHeader ?? false}
              >
                {({ sortDirection }) =>
                  column.isHeaderHidden ? (
                    <span className="sr-only">{column.header}</span>
                  ) : column.allowsSorting ? (
                    <Table.SortableColumnHeader sortDirection={sortDirection}>
                      {column.header}
                    </Table.SortableColumnHeader>
                  ) : (
                    column.header
                  )
                }
              </Table.Column>
            ))}
          </Table.Header>
          <Table.Body renderEmptyState={() => empty}>
            {page.items.map((row) => (
              <Table.Row
                key={getRowId(row)}
                className={open ? 'cursor-pointer' : ''}
                id={getRowId(row)}
                {...(open && {
                  onAction: () => {
                    open(row);
                  },
                })}
              >
                {columns.map((column) => (
                  <Table.Cell key={column.id} className={classes(column)}>
                    {column.cell(row)}
                  </Table.Cell>
                ))}
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
      <Table.Footer>
        <ListPagination page={page.page} pageSize={page.pageSize} total={page.total} />
      </Table.Footer>
    </Table>
  );
}

const SKELETON_ROWS = 8;
const SKELETON_COLUMNS = 4;

export type DataGridSkeletonProps = { rows?: number; columns?: number };

/**
 * The same box as the real grid: it fills the height left over, carries a header bar on the
 * table's own surface, rows at a cell's height, and the paging footer. It uses HeroUI's own table
 * classes for the frame, so the two can't drift apart and nothing moves when the rows arrive.
 */
export function DataGridSkeleton({
  rows = SKELETON_ROWS,
  columns = SKELETON_COLUMNS,
}: DataGridSkeletonProps) {
  const cells = Array.from({ length: columns }, (_, index) => index);

  return (
    <div
      aria-hidden
      className="table-root table-root--primary min-h-96 w-full flex-1 grid-rows-[minmax(0,1fr)_auto]"
    >
      <div className="min-h-0 overflow-hidden">
        <div className="table__header flex items-center gap-6 px-4 py-2.5">
          {cells.map((cell) => (
            <Skeleton
              key={cell}
              className={`h-4 rounded-md ${cell === 0 ? 'w-40 flex-1' : 'w-20'}`}
            />
          ))}
        </div>
        <div className="flex flex-col overflow-hidden rounded-lg bg-surface">
          {Array.from({ length: rows }, (_, row) => (
            <div
              key={row}
              className="flex items-center gap-6 border-b border-separator-tertiary/50 px-4 py-3 last:border-b-0"
            >
              {cells.map((cell) => (
                <Skeleton
                  key={cell}
                  className={`h-5 rounded-md ${cell === 0 ? 'w-48 flex-1' : 'w-20'}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 px-4 py-2.5">
        <Skeleton className="h-5 w-32 rounded-md" />
        <Skeleton className="h-8 w-44 rounded-md" />
      </div>
    </div>
  );
}
