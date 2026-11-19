'use client';

import { Table } from '@heroui/react';
import type { Page } from '@mela/contracts';
import type { ReactNode } from 'react';

import { ListPagination } from './list-pagination';

/** Up to this many rows a table is shorter than the floor below, so it is as tall as its rows. */
const ROWS_UNDER_FLOOR = 5;

/**
 * A list page's table takes the height left and scrolls inside it, never shorter than a few rows.
 * It grows only as far as its rows, though: four team members filling the window left a grey
 * block under them with the pager at the bottom of the screen. `rows` is left out by the empty
 * frame, which does fill the page, so its message sits in the middle of it.
 */
export const frameClasses = (isPending: boolean, rows?: number) => {
  const size =
    rows === undefined
      ? 'flex-1 in-data-page-fill:min-h-96'
      : `flex-initial min-h-0 ${rows > ROWS_UNDER_FLOOR ? 'in-data-page-fill:min-h-96' : ''}`;

  return `@container/grid ${size} grid-rows-[minmax(0,1fr)_auto] transition-opacity duration-(--duration-base) ease-move motion-reduce:transition-none ${isPending ? 'opacity-60' : ''}`;
};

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
