import { Skeleton } from '@heroui/react';

import { DataGridSkeleton } from './data/data-grid';

const CARD_COUNT = 6;

function Header() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-8 w-56 rounded-md" />
      <Skeleton className="h-5 w-80 max-w-full rounded-md" />
    </div>
  );
}

function Toolbar() {
  return (
    <div className="flex gap-2">
      <Skeleton className="h-9 w-72 max-w-full rounded-md" />
      <Skeleton className="h-9 w-40 rounded-md" />
    </div>
  );
}

export type KpisProps = { count?: number };

function Kpis({ count = 4 }: KpisProps) {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg lg:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex flex-col gap-2 bg-surface p-5">
          <Skeleton className="h-4 w-20 rounded-md" />
          <Skeleton className="h-7 w-32 rounded-md" />
          <Skeleton className="h-4 w-24 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export type PanelProps = { className?: string };

function Panel({ className = '' }: PanelProps) {
  return (
    <div className={`flex flex-col gap-4 rounded-lg bg-surface p-5 ${className}`}>
      <Skeleton className="h-5 w-32 rounded-md" />
      <Skeleton className="h-60 w-full rounded-md" />
    </div>
  );
}

export type PageProps = { children: React.ReactNode };

/** Shares a boundary's semantics, so a screen reader hears one "Loading" and no placeholders. */
function Page({ children }: PageProps) {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-6" role="status">
      {children}
    </div>
  );
}

export type ListPageSkeletonProps = { hasHeader?: boolean };

export function ListPageSkeleton({ hasHeader = true }: ListPageSkeletonProps) {
  return (
    <Page>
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
      <Kpis count={3} />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" />
        <Panel />
      </div>
    </Page>
  );
}

export function EventOverviewSkeleton() {
  return (
    <Page>
      <Kpis />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel className="xl:col-span-2" />
        <Panel />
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
          <div key={index} className="overflow-hidden rounded-lg bg-surface">
            <Skeleton className="aspect-[2/1] w-full rounded-none" />
            <div className="flex flex-col gap-2 p-4">
              <Skeleton className="h-5 w-3/4 rounded-md" />
              <Skeleton className="h-4 w-1/2 rounded-md" />
              <Skeleton className="h-4 w-2/3 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </Page>
  );
}

export function BoardSkeleton() {
  return (
    <Page>
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex w-80 shrink-0 flex-col gap-3 rounded-lg bg-surface p-4">
            <Skeleton className="h-5 w-32 rounded-md" />
            <Skeleton className="h-20 w-full rounded-md" />
            <Skeleton className="h-20 w-full rounded-md" />
            <Skeleton className="h-20 w-full rounded-md" />
          </div>
        ))}
      </div>
    </Page>
  );
}
