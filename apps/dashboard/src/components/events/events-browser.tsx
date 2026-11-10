'use client';

import {
  Calendar,
  Ellipsis,
  LayoutCellsLarge,
  ListUl,
  Pencil,
  Plus,
  Receipt,
  Ticket,
} from '@gravity-ui/icons';
import {
  Button,
  Card,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  Paragraph,
} from '@heroui/react';
import { EVENT_STATUSES } from '@mela/contracts';
import type { EventSales, EventView, Page } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';
import { EmptyState, Segmented } from '@mela/ui';
import type { Route } from 'next';
import { useState, type ReactNode } from 'react';

import { EVENTS_VIEW_COOKIE, type EventsView } from '../../lib/event-view';
import { EVENT_STATUS_LABELS, eventStatusChip } from '../../lib/labels/event-status';
import { AppLink } from '../../shared/app-link';
import { ButtonLink } from '../../shared/button-link';
import { DataGrid, type DataColumn } from '../../shared/data/data-grid';
import { ListPagination } from '../../shared/data/list-pagination';
import { useList } from '../../shared/data/list-scope';
import { ListToolbar } from '../../shared/data/list-toolbar';
import { EventArtwork } from '../../shared/event-artwork';
import { useProgressRouter } from '../../shared/use-progress-router';

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

const STATUS_FILTER = {
  param: 'status',
  label: 'Filter by status',
  allLabel: 'All events',
  options: EVENT_STATUSES.map((value) => ({ value, label: EVENT_STATUS_LABELS[value] })),
};

/** Labels are formatted on the server, because browsers name timezones differently. */
export type EventRow = EventView & {
  startsLabel: string;
  dayLabel: string;
  monthLabel: string;
  /** Null until something sells, or when this member's role can't see sales. */
  sales: EventSales | null;
};

const eventHref = ({ slug }: EventRow) => `/events/${slug}`;

export type StatusChipProps = { event: EventView };

function StatusChip({ event }: StatusChipProps) {
  const { label, color } = eventStatusChip(event);

  return (
    <Chip color={color} size="sm" variant="soft">
      {label}
    </Chip>
  );
}

export type EventMenuProps = { event: EventRow; canEdit: boolean };

function EventMenu({ event, canEdit }: EventMenuProps) {
  const router = useProgressRouter();

  return (
    <DropdownRoot>
      <Button isIconOnly aria-label={`${event.name} actions`} size="sm" variant="ghost">
        <Ellipsis aria-hidden />
      </Button>
      <DropdownPopover>
        <DropdownMenu
          aria-label={`${event.name} actions`}
          onAction={(key) => {
            router.push(`/events/${event.slug}/${String(key)}` as Route);
          }}
        >
          {canEdit ? (
            <DropdownItem id="settings" textValue="Edit details">
              <Pencil aria-hidden />
              <Label>Edit details</Label>
            </DropdownItem>
          ) : null}
          <DropdownItem id="tickets" textValue="Manage tickets">
            <Ticket aria-hidden />
            <Label>Manage tickets</Label>
          </DropdownItem>
          <DropdownItem id="orders" textValue="View orders">
            <Receipt aria-hidden />
            <Label>View orders</Label>
          </DropdownItem>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}

export type SalesLineProps = { sales: EventSales | null };

function SalesLine({ sales }: SalesLineProps) {
  return (
    <Paragraph size="sm" className="text-muted tabular-nums">
      {sales ? (
        <>
          <span className="font-medium text-foreground">{formatCount(sales.items)}</span> sold ·{' '}
          <span className="font-medium text-foreground">{formatMoney(sales.gross)}</span>
        </>
      ) : (
        'No sales yet'
      )}
    </Paragraph>
  );
}

export type EventCardProps = {
  event: EventRow;
  canEdit: boolean;
  showSales: boolean;
};

function EventCard({ event, canEdit, showSales }: EventCardProps) {
  const { id, name, venueName, city, dayLabel, monthLabel, startsLabel, coverImageUrl } = event;

  return (
    <Card className="group relative gap-0 overflow-hidden p-0 transition-colors hover:bg-surface-secondary">
      <div className="relative">
        <EventArtwork
          className="aspect-[2/1] w-full"
          id={id}
          imageUrl={coverImageUrl}
          name={name}
        />
        <div className="absolute top-3 left-3 flex w-11 flex-col items-center rounded-md bg-background py-1 leading-tight">
          <span className="text-[0.65rem] font-medium text-muted uppercase">{monthLabel}</span>
          <span className="text-base font-semibold tabular-nums">{dayLabel}</span>
        </div>
        <div className="absolute top-3 right-3">
          <StatusChip event={event} />
        </div>
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div className="flex min-w-0 flex-col gap-1">
          {/* The whole card is the target, while this stays the one thing a keyboard stops on. */}
          <AppLink
            prefetchOnHover
            className="truncate font-semibold outline-none after:absolute after:inset-0 focus-visible:underline"
            href={eventHref(event) as Route}
          >
            {name}
          </AppLink>
          <Paragraph size="sm" className="truncate text-muted">
            {startsLabel}
          </Paragraph>
          <Paragraph size="sm" className="truncate text-muted">
            {venueName}, {city}
          </Paragraph>
        </div>
        <div className="flex min-h-8 items-center justify-between gap-2 border-t border-separator pt-3">
          {showSales ? <SalesLine sales={event.sales} /> : <span />}
          <div className="relative z-10 -my-1">
            <EventMenu canEdit={canEdit} event={event} />
          </div>
        </div>
      </div>
    </Card>
  );
}

const VIEW_OPTIONS = [
  { id: 'cards', label: 'Card view', icon: LayoutCellsLarge },
  { id: 'table', label: 'Table view', icon: ListUl },
];

export type ViewToggleProps = {
  view: EventsView;
  onChange: (next: EventsView) => void;
};

function ViewToggle({ view, onChange }: ViewToggleProps) {
  return (
    <Segmented
      label="View"
      options={VIEW_OPTIONS}
      size="md"
      value={view}
      onChange={(next) => {
        onChange(next === 'table' ? 'table' : 'cards');
      }}
    />
  );
}

export type EventsBrowserProps = {
  page: Page<EventRow>;
  canEdit: boolean;
  defaultView: EventsView;
  isFiltered: boolean;
  showSales: boolean;
};

export function EventsBrowser({
  page,
  canEdit,
  defaultView,
  isFiltered,
  showSales,
}: EventsBrowserProps) {
  const { isPending } = useList();
  const [view, setView] = useState(defaultView);

  function changeView(next: EventsView) {
    setView(next);
    document.cookie = `${EVENTS_VIEW_COOKIE}=${next}; path=/; max-age=${String(COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
  }

  /**
   * A link to `/events/new`, not a drawer. Creating an event is a multi-step form with its own
   * address, so it is a page: it can be linked to, reloaded, shared and backed out of, and the
   * steps are reachable without a sheet on top of the list that started it.
   */
  const createButton = canEdit && (
    <ButtonLink href="/events/new">
      <Plus aria-hidden />
      Create event
    </ButtonLink>
  );

  const noResults: ReactNode = isFiltered ? (
    <EmptyState icon={Calendar} title="No events match">
      Try another search or status.
    </EmptyState>
  ) : (
    <EmptyState action={createButton} icon={Calendar} size="lg" title="No events yet">
      {canEdit
        ? 'Create your first event to start selling tickets.'
        : 'Events will appear here once someone creates one.'}
    </EmptyState>
  );

  const columns: DataColumn<EventRow>[] = [
    {
      id: 'name',
      header: 'Event',
      isRowHeader: true,
      allowsSorting: true,
      cell: (event) => (
        <AppLink
          prefetchOnHover
          className="flex items-center gap-3 font-medium outline-none hover:underline focus-visible:underline"
          href={eventHref(event) as Route}
        >
          <EventArtwork
            className="size-9 shrink-0 rounded-md !p-0 [&>span]:hidden"
            id={event.id}
            imageUrl={event.coverImageUrl}
            name={event.name}
          />
          {event.name}
        </AppLink>
      ),
    },
    {
      id: 'startsAt',
      card: 'meta' as const,
      header: 'Starts',
      allowsSorting: true,
      from: 'roomy',
      cell: ({ startsLabel }) => <span className="whitespace-nowrap">{startsLabel}</span>,
    },
    {
      id: 'venue',
      card: 'meta' as const,
      header: 'Venue',
      from: 'widest',
      cell: ({ venueName, city }) => `${venueName}, ${city}`,
    },
    ...(showSales
      ? [
          {
            id: 'sold',
            card: 'meta' as const,
            header: 'Sold',
            from: 'wide' as const,
            align: 'end' as const,
            cell: ({ sales }: EventRow) => (
              <span className="tabular-nums">{formatCount(sales?.items ?? 0)}</span>
            ),
          },
          {
            id: 'gross',
            card: 'amount' as const,
            header: 'Revenue',
            from: 'wide' as const,
            align: 'end' as const,
            cell: ({ sales }: EventRow) => (
              <span className="tabular-nums">
                {sales ? formatMoney(sales.gross) : <span className="text-muted">–</span>}
              </span>
            ),
          },
        ]
      : []),
    {
      id: 'status',
      card: 'state' as const,
      header: 'Status',
      allowsSorting: true,
      cell: (event) => <StatusChip event={event} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (event) => <EventMenu canEdit={canEdit} event={event} />,
    },
  ];

  return (
    <>
      <ListToolbar filters={[STATUS_FILTER]} searchLabel="Search events">
        <ViewToggle view={view} onChange={changeView} />
        {createButton}
      </ListToolbar>

      {page.total === 0 ? (
        noResults
      ) : view === 'cards' ? (
        <>
          <div
            className={`-m-1 grid min-h-0 flex-1 auto-rows-max gap-4 overflow-y-auto p-1 transition-opacity sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 ${isPending ? 'opacity-60' : ''}`}
          >
            {page.items.map((event) => (
              <EventCard key={event.id} canEdit={canEdit} event={event} showSales={showSales} />
            ))}
          </div>
          <ListPagination page={page.page} pageSize={page.pageSize} total={page.total} />
        </>
      ) : (
        <DataGrid
          columns={columns}
          defaultSort={{ column: 'startsAt', direction: 'asc' }}
          empty={noResults}
          getRowId={({ id }) => id}
          label="Events"
          page={page}
          rowHref={eventHref}
        />
      )}
    </>
  );
}
