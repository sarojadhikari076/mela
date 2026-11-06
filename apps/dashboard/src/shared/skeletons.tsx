import { Card, Skeleton } from '@heroui/react';
import type { ReactNode } from 'react';

import { KpiGroup, type KpiGroupProps } from './charts/kpi';
import { DataGridSkeleton } from './data/data-grid';
import { PageFill } from './shell/page-fill';

const CARD_COUNT = 6;
const BOARD_COLUMNS = 3;
const BOARD_CARDS = 3;
const PANEL_ROWS = 4;

/**
 * A skeleton is a promise about the layout, so each piece here is built from the component it
 * stands in for, at the same size: `PageFill` and `DataGrid` for a list, `KpiGroup` for the
 * figures, and `Card` with a panel's own padding for a panel. Only the text inside is a
 * placeholder, so nothing moves when the real thing arrives (doc 04).
 */

/** `PageHeader`: a `text-2xl` heading over a `text-base` line. */
function Header() {
  return (
    <div className="flex flex-col gap-1">
      <Skeleton className="h-8 w-64 max-w-full rounded-md" />
      <Skeleton className="h-6 w-96 max-w-full rounded-md" />
    </div>
  );
}

/** `ListToolbar`: a search field, one filter, and nothing on the right until it's known. */
function Toolbar() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Skeleton className="h-10 w-full rounded-md sm:w-72 md:h-9" />
      <Skeleton className="h-10 w-40 rounded-md md:h-9" />
    </div>
  );
}

export type KpiCellProps = { hasChart?: boolean };

/** One `Kpi`: label, figure, detail, and room for the sparkline under it. */
function KpiCell({ hasChart = true }: KpiCellProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1 p-5">
      <Skeleton className="h-5 w-24 rounded-md" />
      <Skeleton className="h-8 w-32 rounded-md" />
      <Skeleton className="h-5 w-20 rounded-md" />
      {hasChart && <Skeleton className="mt-2 h-8 w-full rounded-md" />}
    </div>
  );
}

export type KpisProps = { columns?: KpiGroupProps['columns']; count?: number; hasChart?: boolean };

function Kpis({ columns = 4, count = columns, hasChart = true }: KpisProps) {
  return (
    <KpiGroup columns={columns}>
      {Array.from({ length: count }, (_, index) => (
        <KpiCell key={index} hasChart={hasChart} />
      ))}
    </KpiGroup>
  );
}

export type PanelSkeletonProps = { className?: string; children: ReactNode };

/** `Panel`: the same card, padding and gap, with a `text-base` heading at the top. */
function PanelSkeleton({ className = '', children }: PanelSkeletonProps) {
  return (
    <Card className={`gap-4 p-5 ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <Skeleton className="h-6 w-32 rounded-md" />
      </div>
      {children}
    </Card>
  );
}

export type ChartPanelProps = { className?: string };

function ChartPanel({ className = '' }: ChartPanelProps) {
  return (
    <PanelSkeleton className={className}>
      <Skeleton className="h-60 w-full rounded-md" />
    </PanelSkeleton>
  );
}

export type RowsPanelProps = { className?: string; rows?: number };

function RowsPanel({ className = '', rows = PANEL_ROWS }: RowsPanelProps) {
  return (
    <PanelSkeleton className={className}>
      <div className="flex flex-col gap-3">
        {Array.from({ length: rows }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full rounded-md" />
        ))}
      </div>
    </PanelSkeleton>
  );
}

export type PageProps = { children: ReactNode; isFill?: boolean };

/** Shares a boundary's semantics, so a screen reader hears one "Loading" and no placeholders. */
function Page({ children, isFill = false }: PageProps) {
  const shared = { 'aria-busy': true as const, 'aria-label': 'Loading', role: 'status' };

  return isFill ? (
    <PageFill {...shared}>{children}</PageFill>
  ) : (
    <div {...shared} className="flex flex-col gap-6">
      {children}
    </div>
  );
}

export type ListPageSkeletonProps = { hasHeader?: boolean };

export function ListPageSkeleton({ hasHeader = true }: ListPageSkeletonProps) {
  return (
    <Page isFill>
      {hasHeader && <Header />}
      <Toolbar />
      <DataGridSkeleton />
    </Page>
  );
}

export function DashboardSkeleton() {
  return (
    <Page>
      <Header />
      <Kpis columns={3} />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <ChartPanel className="xl:col-span-2" />
        <RowsPanel rows={3} />
      </div>
      <RowsPanel />
    </Page>
  );
}

export function EventOverviewSkeleton() {
  return (
    <Page>
      <Kpis columns={4} hasChart={false} />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <ChartPanel className="xl:col-span-2" />
        <RowsPanel rows={3} />
      </div>
    </Page>
  );
}

export function EventCardsSkeleton() {
  return (
    <Page>
      <Header />
      <Toolbar />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: CARD_COUNT }, (_, index) => (
          <Card key={index} className="overflow-hidden p-0">
            <Skeleton className="aspect-[2/1] w-full rounded-none" />
            <div className="flex flex-col gap-2 p-4">
              <Skeleton className="h-5 w-3/4 rounded-md" />
              <Skeleton className="h-4 w-1/2 rounded-md" />
              <Skeleton className="h-4 w-2/3 rounded-md" />
            </div>
          </Card>
        ))}
      </div>
    </Page>
  );
}

export function BoardSkeleton() {
  return (
    <Page isFill>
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
