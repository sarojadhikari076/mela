'use client';

import { Skeleton, Table, type SortDescriptor } from '@heroui/react';
import type { Page } from '@ticketpulse/contracts';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';

import { ListPagination } from './list-pagination';
import { useList } from './list-scope';

/** The width a column needs before it's worth showing. Below it, the row header carries it. */
const FROM = { sm: 'hidden sm:table-cell', md: 'hidden md:table-cell', lg: 'hidden lg:table-cell' };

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
};

const alignment = (align: DataColumn<never>['align']) => (align === 'end' ? 'text-end' : '');

function classes<Row>({ align, from }: DataColumn<Row>) {
  return `${alignment(align)} ${from ? FROM[from] : ''}`.trim();
}

/** Opaque, so rows scrolling underneath don't show through the header. */
const STICKY_HEADER = 'sticky top-0 z-10 bg-surface-secondary';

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

  return (
    <Table
      className={`min-h-96 flex-1 grid-rows-[minmax(0,1fr)_auto] transition-opacity duration-(--duration-base) ease-move motion-reduce:transition-none ${isPending ? 'opacity-60' : ''}`}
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
                className={rowHref || onRowAction ? 'cursor-pointer' : ''}
                id={getRowId(row)}
                {...((rowHref || onRowAction) && {
                  onAction: () => {
                    if (onRowAction) {
                      onRowAction(row);
                    } else if (rowHref) {
                      router.push(rowHref(row) as Route);
                    }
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
