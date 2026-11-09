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
  /** A column wherever there is a table at all, and a labelled line on the card below that. */
  roomy: '',
  /** Expanded and up: a wide window, or 1024px with the sidebar collapsed. */
  wide: '@min-[600px]/grid:hidden @min-[840px]/grid:table-cell',
  /** Large and up. There is room for everything and the row can be read across. */
  widest: '@min-[600px]/grid:hidden @min-[1200px]/grid:table-cell',
};

/**
 * Compact: the row stops being a row and the table becomes a stack of cards. Three columns in
 * 358px is a table's remains, and keeping them alive is what forced `break-all` to shred
 * addresses down the page.
 *
 * The shape lives in `globals.css`, keyed on `data-cards`, because it is the same markup
 * restyled rather than a second copy of the rows -- and because `pools-manager` and any other
 * table that is not a `DataGrid` can then opt in with the same two attributes.
 *
 * A column kept off the card is hidden only where the card is the shape.
 */
const CARD_HIDE = '@max-[599.98px]/grid:hidden';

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
  /** Leaves this column off the card, for one that only repeats what the card already shows. */
  offCard?: boolean;
};

const alignment = (align: DataColumn<never>['align']) => (align === 'end' ? 'text-end' : '');

function classes<Row>({ align, from }: DataColumn<Row>) {
  return `${alignment(align)} ${from ? FROM[from] : ''}`.trim();
}

/** Opaque, so rows scrolling underneath don't show through the header. */
const STICKY_HEADER = 'sticky top-0 z-10 bg-surface-secondary';

/** A heading cell: the same tiers, and it never becomes a card line because the head is gone. */
function headClasses<Row>(column: DataColumn<Row>) {
  return `${STICKY_HEADER} ${classes(column)}`.trim();
}

function cellClasses<Row>(column: DataColumn<Row>) {
  return `${classes(column)} ${column.offCard ? CARD_HIDE : ''}`.trim();
}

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
    // `@container/grid` is what every tier above is measured against, and it is named so that a
    // drawer or a card nested inside a cell can own a container without stealing this one. The
    // container is on the root rather than the scroll container because a container must not be
    // resized by its own query, and the root is sized by the shell.
    //
    // Nothing is measured in JavaScript: a container query has the shape before the first paint,
    // where a `ResizeObserver` would only have it after one.
    <Table
      data-cards
      className={`@container/grid min-h-96 flex-1 grid-rows-[minmax(0,1fr)_auto] transition-opacity duration-(--duration-base) ease-move motion-reduce:transition-none ${isPending ? 'opacity-60' : ''}`}
    >
      <Table.ScrollContainer className="min-h-0 overflow-auto overscroll-contain">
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
                className={headClasses(column)}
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
                  <Table.Cell
                    key={column.id}
                    className={cellClasses(column)}
                    data-label={column.isHeaderHidden || column.isRowHeader ? '' : column.header}
                  >
                    <span className="cell-value">{column.cell(row)}</span>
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
