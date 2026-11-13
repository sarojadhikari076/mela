'use client';

import { Table } from '@heroui/react';
import type { Page } from '@mela/contracts';
import type { ReactNode } from 'react';

import { ListPagination } from './list-pagination';

/**
 * A list page's table fills the page and scrolls inside it, so it is never shorter than a few
 * rows. A table set in a panel among other things is as tall as its rows: the same floor there
 * left one row sitting in 384px of nothing.
 */
export const frameClasses = (isPending: boolean) =>
  `@container/grid flex-1 in-data-page-fill:min-h-96 grid-rows-[minmax(0,1fr)_auto] transition-opacity duration-(--duration-base) ease-move motion-reduce:transition-none ${isPending ? 'opacity-60' : ''}`;

export type EmptyGridProps = {
  empty: ReactNode;
  isPending: boolean;
  page: Omit<Page<unknown>, 'items'>;
};

/**
 * **Nothing to show is not a table with no rows in it.** A heading row over an empty list names
 * columns that have no values under them, and on a phone it is five headings wide in a 358px box,
 * so it scrolls sideways over nothing.
 *
 * Taking the table out is also the only way the message is centred at every width. A table is as
 * tall as its rows, so an empty one sits at the top of a scroll container that fills the page --
 * and the fix that works on a desktop, giving the table `h-full` and letting the cell's
 * `vertical-align` do the rest, does nothing in card mode, where `globals.css` has already made
 * the table and its body `display: block` and left no table box for a percentage height to
 * resolve against.
 *
 * The frame, the footer and the pager stay, so a list does not change shape between one row and
 * none.
 */
export function EmptyGrid({ empty, isPending, page }: EmptyGridProps) {
  return (
    <Table aria-busy={isPending} className={frameClasses(isPending)}>
      <div className="flex min-h-0 items-center justify-center p-6">{empty}</div>
      <Table.Footer>
        <ListPagination
          isTotalCapped={page.isTotalCapped}
          nextCursor={page.nextCursor}
          page={page.page}
          pageSize={page.pageSize}
          total={page.total}
        />
      </Table.Footer>
    </Table>
  );
}
