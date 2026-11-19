import { Skeleton } from '@heroui/react';

import { Page } from '../../../shared/skeletons';

const WEEKS = 5;
const DAYS = 7;
const SLOT_ROWS = 6;

/** The calendar's own shape while its month loads: the month grid from 600px, the strip below. */
export function CalendarSkeleton() {
  return (
    <Page>
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-8 w-44 rounded-md" />
        <Skeleton className="ms-auto h-10 w-40 rounded-md md:h-9" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-10 w-40 rounded-md md:h-9" />
        <Skeleton className="h-6 w-36 rounded-md" />
      </div>
      <div className="hidden grid-cols-7 gap-px overflow-hidden rounded-lg border border-separator bg-separator @medium/page:grid">
        {Array.from({ length: WEEKS * DAYS }, (_, index) => (
          <div key={index} className="flex min-h-24 flex-col gap-2 bg-surface p-2">
            <Skeleton className="h-5 w-10 rounded-md" />
            <Skeleton className="h-3 w-full rounded-md" />
            <Skeleton className="h-3 w-full rounded-md" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 @medium/page:hidden">
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: DAYS }, (_, index) => (
            <Skeleton key={index} className="h-[4.5rem] rounded-lg" />
          ))}
        </div>
        {Array.from({ length: SLOT_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-10 w-full rounded-md" />
        ))}
      </div>
    </Page>
  );
}
