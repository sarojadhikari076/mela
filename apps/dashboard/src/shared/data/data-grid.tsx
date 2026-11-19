'use client';

import { Table, type SortDescriptor } from '@heroui/react';
import type { Page } from '@mela/contracts';
import type { Route } from 'next';
import type { ReactNode } from 'react';

import { useProgressRouter } from '../use-progress-router';

import { EmptyGrid, frameClasses } from './grid-frame';
import { ListPagination } from './list-pagination';
import { useList } from './list-scope';

/**
 * How much room a column needs before it earns its place -- measured against **the table's own
 * width**, not the window's.
 *
 * The window is the wrong ruler, and the arithmetic says why. The table sits in the shell, so its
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
 * width that would pay for more columns, so `lg:table-cell` reveals a column into a space that has
 * not grown by one pixel. And collapsing the sidebar hands the table 184px back, which no window
 * breakpoint notices.
 *
 * A container query asks the table instead, which is the thing that actually has the space.
 *
 * The numbers are Material 3's window size classes -- compact under 600, medium to 839, expanded
 * to 1199, large above -- and they are the right numbers precisely because Material defines them
 * against *the window an app has been given* rather than the device it is on. A phone and a
 * laptop whose sidebar is open are both handed 736px, and neither should pretend otherwise.
 * Collapsing the sidebar moves the table a whole class, from medium to expanded, so the 184px it
 * hands back buys a column.
 *
 * Doc 04 carries the rule, and decision 394 the reasoning: the page skeleton is media queries and
 * what fills a cell of it is not.
 */
const FROM = {
  /** A column wherever there is a table at all, and a labelled line on the card below that. */
  roomy: '',
  /** Expanded and up: a wide window, or 1024px with the sidebar collapsed. */
  wide: '@medium/grid:hidden @expanded/grid:table-cell',
  /** Large and up. There is room for everything and the row can be read across. */
  widest: '@medium/grid:hidden @large/grid:table-cell',
};

/**
 * What a cell becomes once the row is a card.
 *
 * Compact: the row stops being a row. Three columns in 358px is a table's remains, and keeping
 * them alive takes `break-all`, which shreds addresses down the page. The shape lives in
 * `globals.css`, keyed on `data-cards`, because it is the same markup restyled rather than a
 * second copy of the rows.
 *
 * **The card is a ledger line, not a list of labelled values.** Most responsive-table guides say
 * to print the column's name beside each cell, which puts five labels on a card, repeated down the
 * page, with nothing to say which number matters: a spreadsheet that has lost its grid. A
 * transaction list -- which is what these are -- puts the most distinguishing thing on the left
 * and the least on the right (Material's own guidance), and labels nothing, because position and
 * type say what each piece is.
 *
 * So a card has four places:
 *
 * | Slot | Where it lands |
 * |---|---|
 * | `title` | first line, left, the name you would say out loud |
 * | `amount` | first line, right, the figure the row is about |
 * | `meta` | second line, muted; several columns join it with a `·` between them |
 * | `state` | second line, right: a chip, or a word |
 *
 * plus `actions` for a row's menu and `off` for a column the card does without. Left alone, a
 * column lands in `meta`, the row header is the `title` and a column of buttons is `actions`, so
 * a table that says nothing still reads as a line rather than a form.
 */
export type CardSlot = 'title' | 'amount' | 'meta' | 'state' | 'actions' | 'off';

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
  /** Where this column lands once the row is a card. `off` leaves it out of one. */
  card?: CardSlot;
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

/** A column's own choice, or the one its shape implies. */
function cardSlot<Row>(column: DataColumn<Row>): CardSlot {
  if (column.card) {
    return column.card;
  }

  if (column.isRowHeader) {
    return 'title';
  }

  return column.isHeaderHidden ? 'actions' : 'meta';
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
  const router = useProgressRouter();
  const { params, isPending, change } = useList();
  const isEmpty = page.items.length === 0;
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

  if (isEmpty) {
    return <EmptyGrid empty={empty} isPending={isPending} page={page} />;
  }

  const frame = frameClasses(isPending, page.items.length);

  return (
    // `@container/grid` is what every tier above is measured against, and it is named so that a
    // drawer or a card nested inside a cell can own a container without stealing this one. The
    // container is on the root rather than the scroll container because a container must not be
    // resized by its own query, and the root is sized by the shell.
    //
    // Nothing is measured in JavaScript: a container query has the shape before the first paint,
    // where a `ResizeObserver` would only have it after one.
    <Table data-cards className={frame}>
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
                    <Table.SortableColumnHeader
                      // The preset is `flex justify-between`, which parks the label at the start
                      // and the chevron at the end whatever the column says -- so a figures column
                      // would have a left heading over right-aligned numbers, and a wide last
                      // column its chevron a row's width from its name, where it read as a
                      // control of the table (decision 904). The chevron sits beside its heading.
                      className={
                        column.align === 'end' ? 'justify-end gap-1' : 'justify-start gap-1'
                      }
                      sortDirection={sortDirection}
                    >
                      {column.header}
                    </Table.SortableColumnHeader>
                  ) : (
                    column.header
                  )
                }
              </Table.Column>
            ))}
          </Table.Header>
          <Table.Body>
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
                    className={classes(column)}
                    data-card={cardSlot(column)}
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
