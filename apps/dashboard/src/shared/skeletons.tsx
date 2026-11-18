import { Card, Skeleton } from '@heroui/react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { KpiGroup, type KpiGroupProps } from './charts/kpi';
import { DataGridSkeleton } from './data/data-grid-skeleton';
import { PageFill } from './shell/page-fill';

const CARD_COUNT = 6;
const PANEL_ROWS = 4;
const PANELS_COUNT = 3;
const FORM_TABS = 4;
const FORM_FIELDS = 5;

/**
 * One skeleton per page template, each built from the component it stands in for at its size, so
 * nothing moves when the page arrives (doc 04).
 */

export type HeaderProps = {
  /** Whether the title has a line under it. Most of an event's pages have a title alone. */
  hasDescription?: boolean;
};

/** `PageHeader`: a `text-2xl` heading over a `text-base` line. */
function Header({ hasDescription = true }: HeaderProps) {
  return (
    <div className="flex flex-col gap-1">
      <Skeleton className="h-8 w-64 max-w-full rounded-md" />
      {hasDescription && <Skeleton className="h-6 w-96 max-w-full rounded-md" />}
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

export function Kpis({ columns = 4, count = columns, hasChart = true }: KpisProps) {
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

export function ChartPanel({ className = '' }: ChartPanelProps) {
  return (
    <PanelSkeleton className={className}>
      <Skeleton className="h-60 w-full rounded-md" />
    </PanelSkeleton>
  );
}

export type RowsPanelProps = { className?: string; rows?: number };

export function RowsPanel({ className = '', rows = PANEL_ROWS }: RowsPanelProps) {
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
export function Page({ children, isFill = false }: PageProps) {
  const t = useTranslations('common');
  const shared = { 'aria-busy': true as const, 'aria-label': t('loading'), role: 'status' };

  return isFill ? (
    <PageFill {...shared}>{children}</PageFill>
  ) : (
    <div {...shared} className="flex flex-col gap-6">
      {children}
    </div>
  );
}

export type ListPageSkeletonProps = HeaderProps;

export function ListPageSkeleton(header: ListPageSkeletonProps) {
  return (
    <Page isFill>
      <Header {...header} />
      <Toolbar />
      <DataGridSkeleton />
    </Page>
  );
}

/** The overview template: a summary sentence, its figures, a chart and the lists beside it. */
export function OverviewSkeleton() {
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

export function EventCardsSkeleton() {
  return (
    <Page>
      <Header />
      <Toolbar />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {Array.from({ length: CARD_COUNT }, (_, index) => (
          <Card key={index} className="overflow-hidden p-0">
            <Skeleton className="aspect-2/1 w-full rounded-none" />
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

export type PanelsSkeletonProps = HeaderProps & {
  /** How many figures stand above the panels. Left out, there are none. */
  columns?: KpiGroupProps['columns'];
  panels?: number;
  rows?: number;
};

/**
 * A page that is a stack of panels, with or without figures above them: Settings, Security, an
 * event's Door, Capacity and Options tabs, and every page of the platform console that is not a
 * list. The panels sit in the same two-column grid the real pages use above `xl`.
 */
export function PanelsSkeleton({
  columns,
  panels = PANELS_COUNT,
  rows = PANEL_ROWS,
  ...header
}: PanelsSkeletonProps) {
  return (
    <Page>
      <Header {...header} />
      {columns !== undefined && <Kpis columns={columns} hasChart={false} />}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {Array.from({ length: panels }, (_, index) => (
          <RowsPanel key={index} rows={rows} />
        ))}
      </div>
    </Page>
  );
}

export type FormPageSkeletonProps = HeaderProps & { hasTabs?: boolean; fields?: number };

/** A page that is one form: an event's Settings tab, which puts its fields behind tabs. */
export function FormPageSkeleton({
  hasTabs = false,
  fields = FORM_FIELDS,
  ...header
}: FormPageSkeletonProps) {
  return (
    <Page>
      <Header {...header} />
      {hasTabs && (
        <div className="flex gap-2">
          {Array.from({ length: FORM_TABS }, (_, index) => (
            <Skeleton key={index} className="h-9 w-28 rounded-md" />
          ))}
        </div>
      )}
      <Card className="gap-4 p-5">
        {Array.from({ length: fields }, (_, index) => (
          <div key={index} className="flex flex-col gap-1.5">
            <Skeleton className="h-5 w-32 rounded-md" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        ))}
      </Card>
    </Page>
  );
}

const RAIL_FACTS = 6;

/** The detail template: the object's header, two panels, and a rail of facts beside them. */
export function DetailSkeleton() {
  return (
    <Page>
      <Header />
      <div className="grid items-start gap-6 @expanded/page:grid-cols-[minmax(0,1fr)_var(--container-rail)]">
        <div className="flex min-w-0 flex-col gap-6">
          <RowsPanel rows={3} />
          <RowsPanel rows={2} />
        </div>
        <PanelSkeleton>
          <div className="flex flex-col gap-3">
            {Array.from({ length: RAIL_FACTS }, (_, index) => (
              <div key={index} className="flex flex-col gap-1">
                <Skeleton className="h-4 w-20 rounded-md" />
                <Skeleton className="h-5 w-40 max-w-full rounded-md" />
              </div>
            ))}
          </div>
        </PanelSkeleton>
      </div>
    </Page>
  );
}
