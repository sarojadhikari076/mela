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

/**
 * The one table in the dashboard, shaped after HeroUI Pro's Data Grid on free HeroUI parts. The
 * server sorts and pages, so this only says what was asked for (doc 14, decision 151).
 */
export function DataGrid<Row>({
  label,
  columns,
  page,
  getRowId,
  rowHref,
  defaultSort,
  empty,
}: {
  label: string;
  columns: readonly DataColumn<Row>[];
  page: Page<Row>;
  getRowId: (row: Row) => string;
  /** Makes the whole row open this. The row header should still hold a real link. */
  rowHref?: (row: Row) => string;
  defaultSort?: { column: string; direction: 'asc' | 'desc' };
  empty: ReactNode;
}) {
  const router = useRouter();
  const { params, isPending, change } = useList();
  const sorted = params.get('sort') ?? defaultSort?.column;
  const direction = params.get('dir') ?? defaultSort?.direction;
  const sortDescriptor: SortDescriptor | undefined = sorted
    ? { column: sorted, direction: direction === 'asc' ? 'ascending' : 'descending' }
    : undefined;

  return (
    <div className="flex flex-col gap-3">
      <Table className={isPending ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
        <Table.ScrollContainer>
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
                  className={classes(column)}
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
                  className={rowHref ? 'cursor-pointer' : ''}
                  id={getRowId(row)}
                  {...(rowHref && {
                    onAction: () => {
                      router.push(rowHref(row) as Route);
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
      </Table>
      <ListPagination page={page.page} pageSize={page.pageSize} total={page.total} />
    </div>
  );
}

const SKELETON_ROWS = 8;

/** Shaped like the real table, so nothing jumps when it arrives. */
export function DataGridSkeleton({ rows = SKELETON_ROWS }: { rows?: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-px overflow-hidden rounded-lg bg-surface p-1">
      <Skeleton className="h-9 w-full rounded-md" />
      {Array.from({ length: rows }, (_, row) => (
        <Skeleton key={row} className="h-14 w-full rounded-md" />
      ))}
    </div>
  );
}
