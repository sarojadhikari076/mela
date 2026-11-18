import { Card, Skeleton } from '@heroui/react';

import { ChartPanel, Kpis, Page, RowsPanel } from './skeletons';

const TABS = 6;
const BOARD_COLUMNS = 3;
const BOARD_CARDS = 3;

/** `EventHeader`: artwork, name, the state and date line, actions, and the six tabs. */
function EventHeader() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Skeleton className="hidden size-14 shrink-0 rounded-lg sm:block" />
          <div className="flex min-w-0 flex-col gap-1">
            <Skeleton className="h-8 w-64 max-w-full rounded-md" />
            <Skeleton className="h-5 w-80 max-w-full rounded-md" />
          </div>
        </div>
        <Skeleton className="h-10 w-24 shrink-0 rounded-lg md:h-9" />
      </div>
      <div className="flex gap-4 border-b border-separator pb-3">
        {Array.from({ length: TABS }, (_, index) => (
          <Skeleton key={index} className="h-4 w-16 rounded-md" />
        ))}
      </div>
    </div>
  );
}

/** An event's overview under its header. */
function Overview() {
  return (
    <>
      <Kpis columns={4} hasChart={false} />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <ChartPanel className="xl:col-span-2" />
        <RowsPanel rows={3} />
      </div>
    </>
  );
}

/**
 * An event while its layout loads: the header and tabs, then the overview, which is the page an
 * event opens on. Without its own boundary the events list's cards would stand in.
 */
export function EventPageSkeleton() {
  return (
    <Page>
      <EventHeader />
      <Overview />
    </Page>
  );
}

/** The overview alone, under a header the layout has already drawn. */
export function EventOverviewSkeleton() {
  return (
    <Page>
      <Overview />
    </Page>
  );
}

/** The ticket board, which draws the event's header itself. */
export function BoardSkeleton() {
  return (
    <Page isFill>
      <EventHeader />
      <div className="flex min-h-0 flex-1 gap-4 overflow-hidden">
        {Array.from({ length: BOARD_COLUMNS }, (_, column) => (
          <Card key={column} className="w-80 shrink-0 gap-3 p-4">
            <Skeleton className="h-5 w-32 rounded-md" />
            {Array.from({ length: BOARD_CARDS }, (_, card) => (
              <Skeleton key={card} className="h-20 w-full rounded-md" />
            ))}
          </Card>
        ))}
      </div>
    </Page>
  );
}
