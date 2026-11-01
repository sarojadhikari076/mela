'use client';

import { Ellipsis, LayoutCellsLarge, ListUl, Plus } from '@gravity-ui/icons';
import {
  Button,
  Card,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  EmptyStateRoot,
  Heading,
  Label,
  ListBox,
  Paragraph,
  SearchField,
  Select,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
  ToggleButton,
  ToggleButtonGroup,
} from '@heroui/react';
import { EVENT_STATUSES, type EventView } from '@ticketpulse/contracts';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Button as AriaButton } from 'react-aria-components';

import { EVENT_STATUS_COLORS, EVENT_STATUS_LABELS } from '../../lib/event-status';
import { EVENTS_VIEW_COOKIE, type EventsView } from '../../lib/event-view';
import { EventArtwork } from './event-artwork';
import { EventDetailsDrawer } from './event-details-drawer';
import { EventEditDrawer } from './event-edit-drawer';

const ALL_STATUSES = 'ALL';
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** Labels are formatted on the server, because browsers name timezones differently. */
export type EventRow = EventView & {
  startsLabel: string;
  endsLabel: string;
  dayLabel: string;
  monthLabel: string;
};

type OpenPanel = { kind: 'details' | 'edit'; event: EventRow } | { kind: 'create' } | null;

function StatusChip({ status }: { status: EventView['status'] }) {
  return (
    <Chip color={EVENT_STATUS_COLORS[status]} size="sm" variant="soft">
      {EVENT_STATUS_LABELS[status]}
    </Chip>
  );
}

function EventMenu({
  event,
  canEdit,
  onOpen,
}: {
  event: EventRow;
  canEdit: boolean;
  onOpen: (panel: OpenPanel) => void;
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
            if (key === 'details') {
              onOpen({ kind: 'details', event });
            } else if (key === 'edit') {
              onOpen({ kind: 'edit', event });
            } else {
              router.push(`/events/${event.id}/tickets` as Route);
            }
          }}
        >
          <DropdownItem id="details" textValue="View details">
            <Label>View details</Label>
          </DropdownItem>
          {canEdit ? (
            <DropdownItem id="edit" textValue="Edit">
              <Label>Edit</Label>
            </DropdownItem>
          ) : null}
          <DropdownItem id="tickets" textValue="Manage tickets">
            <Label>Manage tickets</Label>
          </DropdownItem>
        </DropdownMenu>
      </DropdownPopover>
    </DropdownRoot>
  );
}

function EventCard({
  event,
  canEdit,
  onOpen,
}: {
  event: EventRow;
  canEdit: boolean;
  onOpen: (panel: OpenPanel) => void;
}) {
  const { id, name, status, venueName, city, dayLabel, monthLabel, startsLabel } = event;
  const { coverImageUrl } = event;

  return (
    <Card className="group relative gap-0 overflow-hidden p-0 transition-shadow hover:shadow-lg">
      <div className="relative">
        <EventArtwork className="h-36" id={id} imageUrl={coverImageUrl} name={name} />
        <div className="absolute top-3 left-3 flex w-11 flex-col items-center rounded-xl bg-background py-1 leading-tight">
          <span className="text-[0.65rem] font-medium text-muted uppercase">{monthLabel}</span>
          <span className="text-base font-semibold tabular-nums">{dayLabel}</span>
        </div>
      </div>
      <div className="flex items-start gap-2 p-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {/* The whole card is the target, while this stays the one thing a keyboard stops on. */}
          <AriaButton
            className="truncate text-left text-sm font-semibold outline-none after:absolute after:inset-0 focus-visible:underline"
            onPress={() => {
              onOpen({ kind: 'details', event });
            }}
          >
            {name}
          </AriaButton>
          <Paragraph size="sm" className="truncate text-muted">
            {startsLabel}
          </Paragraph>
          <Paragraph size="sm" className="truncate text-muted">
            {venueName}, {city}
          </Paragraph>
          <div className="pt-1">
            <StatusChip status={status} />
          </div>
        </div>
        <div className="relative z-10">
          <EventMenu canEdit={canEdit} event={event} onOpen={onOpen} />
        </div>
      </div>
    </Card>
  );
}

function EventsTable({
  events,
  canEdit,
  onOpen,
}: {
  events: EventRow[];
  canEdit: boolean;
  onOpen: (panel: OpenPanel) => void;
}) {
  return (
    <TableRoot>
      <TableScrollContainer>
        <TableContent aria-label="Events">
          <TableHeader>
            <TableColumn isRowHeader>Event</TableColumn>
            <TableColumn>Starts</TableColumn>
            <TableColumn>Venue</TableColumn>
            <TableColumn>Status</TableColumn>
            <TableColumn>
              <span className="sr-only">Actions</span>
            </TableColumn>
          </TableHeader>
          <TableBody>
            {events.map((event) => (
              <TableRow key={event.id} id={event.id}>
                <TableCell>
                  <AriaButton
                    className="flex items-center gap-3 text-left font-medium outline-none hover:underline focus-visible:underline"
                    onPress={() => {
                      onOpen({ kind: 'details', event });
                    }}
                  >
                    <EventArtwork
                      className="size-9 shrink-0 rounded-lg !p-0 [&>span]:hidden"
                      id={event.id}
                      imageUrl={event.coverImageUrl}
                      name={event.name}
                    />
                    {event.name}
                  </AriaButton>
                </TableCell>
                <TableCell>{event.startsLabel}</TableCell>
                <TableCell>
                  {event.venueName}, {event.city}
                </TableCell>
                <TableCell>
                  <StatusChip status={event.status} />
                </TableCell>
                <TableCell>
                  <EventMenu canEdit={canEdit} event={event} onOpen={onOpen} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
    </TableRoot>
  );
}

export function EventsBrowser({
  organizationId,
  events,
  canEdit,
  defaultView,
}: {
  organizationId: string;
  events: EventRow[];
  canEdit: boolean;
  defaultView: EventsView;
}) {
  const [view, setView] = useState(defaultView);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<string>(ALL_STATUSES);
  const [panel, setPanel] = useState<OpenPanel>(null);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return events.filter(
      (event) =>
        // Archived events stay out of the way until someone asks for them.
        (status === ALL_STATUSES ? event.status !== 'ARCHIVED' : event.status === status) &&
        `${event.name} ${event.venueName} ${event.city}`.toLowerCase().includes(needle),
    );
  }, [events, query, status]);

  function changeView(next: EventsView) {
    setView(next);
    document.cookie = `${EVENTS_VIEW_COOKIE}=${next}; path=/; max-age=${String(COOKIE_MAX_AGE_SECONDS)}; samesite=lax`;
  }

  // A saved event comes back from the server with new details, so follow it by id.
  const openEvent =
    panel && panel.kind !== 'create'
      ? (events.find(({ id }) => id === panel.event.id) ?? panel.event)
      : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <SearchField aria-label="Search events" value={query} onChange={setQuery}>
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input className="w-56" placeholder="Search events" />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
        <Select
          aria-label="Filter by status"
          className="w-40"
          value={status}
          onChange={(value) => {
            setStatus(String(value));
          }}
        >
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id={ALL_STATUSES} textValue="All events">
                All events
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {EVENT_STATUSES.map((value) => (
                <ListBox.Item key={value} id={value} textValue={EVENT_STATUS_LABELS[value]}>
                  {EVENT_STATUS_LABELS[value]}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>

        <div className="ml-auto flex items-center gap-2">
          <ToggleButtonGroup
            disallowEmptySelection
            aria-label="View"
            selectedKeys={[view]}
            selectionMode="single"
            size="sm"
            onSelectionChange={(keys) => {
              const [next] = keys;

              if (next === 'cards' || next === 'table') {
                changeView(next);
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
          {canEdit && (
            <Button
              onPress={() => {
                setPanel({ kind: 'create' });
              }}
            >
              <Plus aria-hidden />
              Create event
            </Button>
          )}
        </div>
      </div>

      {events.length === 0 && (
        <EmptyStateRoot className="flex flex-col items-center gap-1 rounded-3xl border border-separator px-6 py-16 text-center">
          <Heading level={2} className="text-lg">
            No events yet
          </Heading>
          <Paragraph size="sm" className="text-muted">
            {canEdit
              ? 'Create your first event to start selling tickets.'
              : 'Events will appear here once someone creates one.'}
          </Paragraph>
        </EmptyStateRoot>
      )}

      {events.length > 0 && visible.length === 0 && (
        <EmptyStateRoot className="flex flex-col items-center gap-1 rounded-3xl border border-separator px-6 py-16 text-center">
          <Heading level={2} className="text-lg">
            No events match
          </Heading>
          <Paragraph size="sm" className="text-muted">
            Try another search or status.
          </Paragraph>
        </EmptyStateRoot>
      )}

      {visible.length > 0 &&
        (view === 'cards' ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visible.map((event) => (
              <EventCard key={event.id} canEdit={canEdit} event={event} onOpen={setPanel} />
            ))}
          </div>
        ) : (
          <EventsTable canEdit={canEdit} events={visible} onOpen={setPanel} />
        ))}

      {panel?.kind === 'details' && openEvent && (
        <EventDetailsDrawer
          canEdit={canEdit}
          event={openEvent}
          onClose={() => {
            setPanel(null);
          }}
          onEdit={() => {
            setPanel({ kind: 'edit', event: openEvent });
          }}
        />
      )}
      {panel?.kind === 'edit' && openEvent && (
        <EventEditDrawer
          event={openEvent}
          organizationId={organizationId}
          onClose={() => {
            setPanel({ kind: 'details', event: openEvent });
          }}
        />
      )}
      {panel?.kind === 'create' && (
        <EventEditDrawer
          organizationId={organizationId}
          onClose={() => {
            setPanel(null);
          }}
        />
      )}
    </div>
  );
}
