'use client';

import { Calendar, Ellipsis, LayoutCellsLarge, ListUl, Plus } from '@gravity-ui/icons';
import {
  Button,
  Card,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  ToggleButton,
  ToggleButtonGroup,
} from '@heroui/react';
import { EVENT_STATUSES } from '@ticketpulse/contracts';
import type { EventSales, EventView, Page } from '@ticketpulse/contracts';
import { formatCount, formatMoney } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';
import type { Route } from 'next';
import NextLink from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { EVENT_STATUS_LABELS, eventStatusChip } from '../../lib/event-status';
import { EVENTS_VIEW_COOKIE, type EventsView } from '../../lib/event-view';
import { DataGrid, type DataColumn } from '../data/data-grid';
import { ListPagination } from '../data/list-pagination';
import { useList } from '../data/list-scope';
import { ListToolbar } from '../data/list-toolbar';
import { EventArtwork } from './event-artwork';
import { EventEditDrawer } from './event-edit-drawer';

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

const eventHref = ({ id }: EventRow) => `/events/${id}`;

function StatusChip({ event }: { event: EventView }) {
  const { label, color } = eventStatusChip(event);

  return (
    <Chip color={color} size="sm" variant="soft">
      {label}
    </Chip>
  );
}

function EventMenu({
  event,
  canEdit,
  onEdit,
}: {
  event: EventRow;
  canEdit: boolean;
  onEdit: (event: EventRow) => void;
}) {
  const router = useRouter();

  return (
    <DropdownRoot>
      <Button isIconOnly aria-label={`${event.name} actions`} size="sm" variant="ghost">
        <Ellipsis aria-hidden />
      </Button>
      <DropdownPopover>
        <DropdownMenu
          aria-label={`${event.name} actions`}
          onAction={(key) => {
            if (key === 'edit') {
              onEdit(event);
            } else {
              router.push(`/events/${event.id}/${String(key)}` as Route);
            }
          }}
        >
          {canEdit ? (
            <DropdownItem id="edit" textValue="Edit details">
              <Label>Edit details</Label>
            </DropdownItem>
          ) : null}
          <DropdownItem id="tickets" textValue="Manage tickets">
            <Label>Manage tickets</Label>
          </DropdownItem>
          <DropdownItem id="orders" textValue="View orders">
            <Label>View orders</Label>
          </DropdownItem>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}

function SalesLine({ sales }: { sales: EventSales | null }) {
  return (
    <p className="text-sm text-muted tabular-nums">
      {sales ? (
        <>
          <span className="font-medium text-foreground">{formatCount(sales.items)}</span> sold ·{' '}
          <span className="font-medium text-foreground">{formatMoney(sales.gross)}</span>
        </>
      ) : (
        'No sales yet'
      )}
    </p>
  );
}

function EventCard({
  event,
  canEdit,
  showSales,
  onEdit,
}: {
  event: EventRow;
  canEdit: boolean;
  showSales: boolean;
  onEdit: (event: EventRow) => void;
}) {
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
          <NextLink
            className="truncate font-semibold outline-none after:absolute after:inset-0 focus-visible:underline"
            href={eventHref(event) as Route}
          >
            {name}
          </NextLink>
          <p className="truncate text-sm text-muted">{startsLabel}</p>
          <p className="truncate text-sm text-muted">
            {venueName}, {city}
          </p>
        </div>
        <div className="flex min-h-8 items-center justify-between gap-2 border-t border-separator pt-3">
          {showSales ? <SalesLine sales={event.sales} /> : <span />}
          <div className="relative z-10 -my-1">
            <EventMenu canEdit={canEdit} event={event} onEdit={onEdit} />
          </div>
        </div>
      </div>
    </Card>
  );
}

function ViewToggle({
  view,
  onChange,
}: {
  view: EventsView;
  onChange: (next: EventsView) => void;
}) {
  return (
    <ToggleButtonGroup
      disallowEmptySelection
      aria-label="View"
      selectedKeys={[view]}
      selectionMode="single"
      size="sm"
      onSelectionChange={(keys) => {
        const [next] = keys;

        if (next === 'cards' || next === 'table') {
          onChange(next);
        }
      }}
    >
      <ToggleButton isIconOnly aria-label="Card view" id="cards">
        <LayoutCellsLarge aria-hidden />
      </ToggleButton>
      <ToggleButton isIconOnly aria-label="Table view" id="table">
        <ListUl aria-hidden />
      </ToggleButton>
    </ToggleButtonGroup>
  );
}

export function EventsBrowser({
  organizationId,
  page,
  canEdit,
  defaultView,
  isFiltered,
  showSales,
}: {
  organizationId: string;
  page: Page<EventRow>;
  canEdit: boolean;
  defaultView: EventsView;
  isFiltered: boolean;
  showSales: boolean;
}) {
  const { isPending } = useList();
  const [view, setView] = useState(defaultView);
  const [editing, setEditing] = useState<EventRow | 'new' | null>(null);

  function changeView(next: EventsView) {
    setView(next);
    document.cookie = `${EVENTS_VIEW_COOKIE}=${next}; path=/; max-age=${String(COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
  }

  const createButton = canEdit && (
    <Button
      onPress={() => {
        setEditing('new');
      }}
    >
      <Plus aria-hidden />
      Create event
    </Button>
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
        <NextLink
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
        </NextLink>
      ),
    },
    {
      id: 'startsAt',
      header: 'Starts',
      allowsSorting: true,
      from: 'sm',
      cell: ({ startsLabel }) => <span className="whitespace-nowrap">{startsLabel}</span>,
    },
    {
      id: 'venue',
      header: 'Venue',
      from: 'lg',
      cell: ({ venueName, city }) => `${venueName}, ${city}`,
    },
    ...(showSales
      ? [
          {
            id: 'sold',
            header: 'Sold',
            from: 'md' as const,
            align: 'end' as const,
            cell: ({ sales }: EventRow) => (
              <span className="tabular-nums">{formatCount(sales?.items ?? 0)}</span>
            ),
          },
          {
            id: 'gross',
            header: 'Revenue',
            from: 'md' as const,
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
      header: 'Status',
      allowsSorting: true,
      cell: (event) => <StatusChip event={event} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      isHeaderHidden: true,
      align: 'end',
      cell: (event) => <EventMenu canEdit={canEdit} event={event} onEdit={setEditing} />,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <ListToolbar filters={[STATUS_FILTER]} searchLabel="Search events">
        <ViewToggle view={view} onChange={changeView} />
        {createButton}
      </ListToolbar>

      {page.total === 0 ? (
        noResults
      ) : view === 'cards' ? (
        <div className="flex flex-col gap-4">
          <div
            className={`grid gap-4 transition-opacity sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 ${isPending ? 'opacity-60' : ''}`}
          >
            {page.items.map((event) => (
              <EventCard
                key={event.id}
                canEdit={canEdit}
                event={event}
                showSales={showSales}
                onEdit={setEditing}
              />
            ))}
          </div>
          <ListPagination page={page.page} pageSize={page.pageSize} total={page.total} />
        </div>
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

      {editing !== null && (
        <EventEditDrawer
          organizationId={organizationId}
          {...(editing !== 'new' && { event: editing })}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
