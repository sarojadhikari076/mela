'use client';

import { Skeleton } from '@heroui/react';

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
