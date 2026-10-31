'use client';

import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { CircleInfo, Ellipsis, Grip, Plus } from '@gravity-ui/icons';
import {
  Button,
  Card,
  Chip,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  DropdownSection,
  EmptyStateRoot,
  Header,
  Heading,
  Label,
  ListBox,
  Paragraph,
  SearchField,
  Select,
  toast,
  Tooltip,
} from '@heroui/react';
import {
  ticketCategoriesControllerAddStarter,
  ticketCategoriesControllerRemove,
  ticketCategoriesControllerReorder,
  ticketTypesControllerDuplicate,
  ticketTypesControllerMove,
  ticketTypesControllerSetStatus,
} from '@ticketpulse/api-client';
import {
  CATEGORY_STARTERS,
  type CategoryStarter,
  type CategoryView,
  type EventView,
  type OptionGroupView,
  type PoolView,
  type TicketSalesState,
  type TicketStatus,
} from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

import { browserApi } from '../../lib/browser-api';
import { TICKET_SALES_STATE_LABELS } from '../../lib/ticket-labels';
import type { BoardTicket } from '../../lib/ticket-timing';
import { CategoryDialog } from './category-dialog';
import { TicketCard } from './ticket-card';
import { TicketDrawer } from './ticket-drawer';

type Column = { category: CategoryView; tickets: BoardTicket[] };

type OpenPanel =
  | { kind: 'category'; category?: CategoryView }
  | { kind: 'ticket'; category: CategoryView; ticket?: BoardTicket }
  | null;

type Dragged = { type: 'card'; ticket: BoardTicket } | { type: 'column'; column: Column } | null;

/**
 * Quiet until wanted on a device that can hover. Touch and keyboard users always get them. They
 * keep their space while hidden and sit at the end of the row, so nothing shifts or looks indented.
 */
const REVEAL_ON_CARD =
  'pointer-fine:opacity-0 pointer-fine:group-hover/card:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:group-focus-within/card:opacity-100 transition-opacity';
const REVEAL_ON_COLUMN =
  'pointer-fine:opacity-0 pointer-fine:group-hover/column:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:group-focus-within/column:opacity-100 transition-opacity';

const UNSAVED = "We couldn't save that, so it's back where it was.";
const SHOWN_BY_DEFAULT = 'ACTIVE_ONLY';

const STARTER_LABELS: Record<CategoryStarter, string> = {
  FESTIVAL: 'Festival',
  GIG: 'Gig or club night',
  CONFERENCE: 'Conference',
};

const FEE_NOTES: Record<EventView['feeMode'], string> = {
  PASS_ON: "TicketPulse's fee is added to the price buyers pay, so you receive your full price.",
  ABSORB: "TicketPulse's fee comes out of your price, so buyers pay exactly what you set.",
};

function toColumns(categories: CategoryView[], tickets: BoardTicket[]): Column[] {
  return categories.map((category) => ({
    category,
    tickets: tickets.filter(({ categoryId }) => categoryId === category.id),
  }));
}

/** Cards only land on cards in the column under the pointer, and columns only on columns. */
const detectCollisions: CollisionDetection = (args) => {
  const columns = args.droppableContainers.filter(({ data }) => data.current?.type === 'column');

  if (args.active.data.current?.type === 'column') {
    return closestCenter({ ...args, droppableContainers: columns });
  }

  const hits = pointerWithin(args);
  const within = (hits.length > 0 ? hits : rectIntersection(args)).map(({ id }) => id);
  // Best overlap first, so the column under the card wins over one it only clips.
  const column = within.flatMap((id) => columns.find((entry) => entry.id === id) ?? [])[0];
  const cards = args.droppableContainers.filter(
    ({ data }) => data.current?.type === 'card' && data.current.columnId === column?.id,
  );

  if (cards.length > 0) {
    return closestCorners({ ...args, droppableContainers: cards });
  }

  return column ? [{ id: column.id }] : [];
};

/** Keeps a moved item's handle focused, even when moving it remounts it in another column. */
function focusHandle(id: string) {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(`[data-handle="${id}"]`)?.focus();
  });
}

function SortableCard({
  ticket,
  isDragDisabled,
  menu,
  onHandleKeyDown,
}: {
  ticket: BoardTicket;
  isDragDisabled: boolean;
  menu: ReactNode;
  onHandleKeyDown: (event: KeyboardEvent) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: ticket.id,
    data: { type: 'card', columnId: ticket.categoryId },
    disabled: isDragDisabled,
  });

  return (
    <div
      ref={setNodeRef}
      className={`group/card ${isDragging ? 'opacity-40' : ''} ${isDragDisabled ? '' : 'cursor-grab touch-pan-y'}`}
      data-testid={`ticket-${ticket.name}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...listeners}
    >
      <TicketCard
        ticket={ticket}
        controls={
          // Pulled into the row's padding, so a 32px button doesn't make the title's row taller.
          <div className="-my-1.5 -mr-1.5 flex shrink-0 items-center">
            {!isDragDisabled && (
              <button
                ref={setActivatorNodeRef}
                aria-label={`Reorder ${ticket.name}`}
                className={`shrink-0 cursor-grab rounded text-muted focus-visible:outline-2 focus-visible:outline-focus ${REVEAL_ON_CARD}`}
                data-handle={ticket.id}
                type="button"
                {...attributes}
                onKeyDown={onHandleKeyDown}
              >
                <Grip aria-hidden />
              </button>
            )}
            {menu}
          </div>
        }
      />
    </div>
  );
}

function SortableColumn({
  column,
  isDragDisabled,
  canEdit,
  children,
  menu,
  onAdd,
  onHandleKeyDown,
}: {
  column: Column;
  isDragDisabled: boolean;
  canEdit: boolean;
  children: ReactNode;
  menu: ReactNode;
  onAdd: () => void;
  onHandleKeyDown: (event: KeyboardEvent) => void;
}) {
  const { category, tickets } = column;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: category.id, data: { type: 'column' }, disabled: isDragDisabled });

  return (
    <section
      ref={setNodeRef}
      aria-label={category.name}
      className={`group/column flex h-full w-72 shrink-0 snap-start flex-col rounded-3xl bg-default/50 ${isDragging ? 'opacity-40' : ''}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-separator pr-2.5 pl-4">
        <Heading level={2} className="min-w-0 truncate text-sm font-semibold">
          {category.name}
        </Heading>
        <Chip size="sm">{tickets.length}</Chip>
        <div className="ml-auto flex shrink-0 items-center">
          {!isDragDisabled && (
            <button
              ref={setActivatorNodeRef}
              aria-label={`Reorder ${category.name}`}
              className={`shrink-0 cursor-grab touch-none rounded text-muted focus-visible:outline-2 focus-visible:outline-focus ${REVEAL_ON_COLUMN}`}
              data-handle={category.id}
              type="button"
              {...attributes}
              {...listeners}
              onKeyDown={onHandleKeyDown}
            >
              <Grip aria-hidden />
            </button>
          )}
          {menu && <div className={REVEAL_ON_COLUMN}>{menu}</div>}
        </div>
      </header>

      <SortableContext
        id={category.id}
        items={tickets.map(({ id }) => id)}
        strategy={verticalListSortingStrategy}
      >
        {/* Only this part scrolls, so the title and the add button are always in reach. */}
        <div className="flex min-h-0 flex-1 flex-col divide-y divide-border overflow-y-auto overscroll-contain px-1">
          {children}
        </div>
      </SortableContext>

      {canEdit && (
        <footer className="shrink-0 border-t border-separator p-2">
          <Button
            fullWidth
            aria-label={`Add ticket to ${category.name}`}
            size="sm"
            variant="ghost"
            onPress={onAdd}
          >
            <Plus aria-hidden />
            Add ticket
          </Button>
        </footer>
      )}
    </section>
  );
}

/** Pressing it opens it too, because a touch screen has no hover and doesn't count as focus. */
function FeeInfo({ feeMode }: { feeMode: EventView['feeMode'] }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Tooltip delay={0} isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        isIconOnly
        aria-label="How fees work"
        size="sm"
        variant="ghost"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <CircleInfo aria-hidden />
      </Button>
      <Tooltip.Content className="max-w-xs" placement="bottom start">
        {FEE_NOTES[feeMode]} Stripe&apos;s processing fee is charged separately.
      </Tooltip.Content>
    </Tooltip>
  );
}

function BoardSummary({ tickets }: { tickets: BoardTicket[] }) {
  const counts = new Map<TicketSalesState, number>();

  for (const { salesState } of tickets) {
    counts.set(salesState, (counts.get(salesState) ?? 0) + 1);
  }

  const parts = [...counts]
    .filter(([state]) => state !== 'ARCHIVED')
    .map(([state, count]) => `${String(count)} ${TICKET_SALES_STATE_LABELS[state].toLowerCase()}`);

  return (
    <Paragraph size="sm" className="text-muted">
      {parts.join(' · ')}
    </Paragraph>
  );
}

export function TicketBoard({
  organizationId,
  event,
  categories,
  pools,
  optionGroups,
  ticketTypes,
  canEdit,
}: {
  organizationId: string;
  event: EventView;
  categories: CategoryView[];
  pools: PoolView[];
  optionGroups: OptionGroupView[];
  ticketTypes: BoardTicket[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const path = { orgId: organizationId, eventId: event.id };
  const [columns, setColumns] = useState(() => toColumns(categories, ticketTypes));
  const [source, setSource] = useState({ categories, ticketTypes });
  const [panel, setPanel] = useState<OpenPanel>(null);
  const [dragged, setDragged] = useState<Dragged>(null);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<string>(SHOWN_BY_DEFAULT);
  const [announcement, setAnnouncement] = useState('');
  const beforeDrag = useRef(columns);
  const saves = useRef(Promise.resolve());

  // A refresh from the server replaces anything optimistic.
  if (source.categories !== categories || source.ticketTypes !== ticketTypes) {
    setSource({ categories, ticketTypes });
    setColumns(toColumns(categories, ticketTypes));
  }

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // The delay lets a finger scroll the board without picking up a card.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );

  const isFiltered = query.trim() !== '' || stateFilter !== SHOWN_BY_DEFAULT;
  const isDragDisabled = !canEdit || isFiltered;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return columns.map((column) => ({
      ...column,
      tickets: column.tickets.filter(({ name, salesState }) => {
        const matchesState =
          stateFilter === SHOWN_BY_DEFAULT ? salesState !== 'ARCHIVED' : salesState === stateFilter;

        return matchesState && name.toLowerCase().includes(needle);
      }),
    }));
  }, [columns, query, stateFilter]);

  const nameOf = (id: string | number): string => {
    const column = columns.find(({ category }) => category.id === id);
    const ticket = columns.flatMap(({ tickets }) => tickets).find((card) => card.id === id);

    return column?.category.name ?? ticket?.name ?? 'item';
  };

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} is over ${nameOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} dropped on ${nameOf(over.id)}.`
        : `${nameOf(active.id)} dropped.`,
    onDragCancel: ({ active }) => `Cancelled. ${nameOf(active.id)} is back where it was.`,
  };

  /** One at a time, so quick moves reach the server in the order they were made. */
  function enqueueSave(save: () => Promise<void>) {
    saves.current = saves.current.then(save);
  }

  function findColumn(id: string | number): Column | undefined {
    return columns.find(
      ({ category, tickets }) => category.id === id || tickets.some((ticket) => ticket.id === id),
    );
  }

  function onDragStart({ active }: DragStartEvent) {
    beforeDrag.current = columns;

    const column = columns.find(({ category }) => category.id === active.id);
    const ticket = columns.flatMap(({ tickets }) => tickets).find(({ id }) => id === active.id);

    setDragged(column ? { type: 'column', column } : ticket ? { type: 'card', ticket } : null);
  }

  /** A card joins the column it's over straight away, so the column can make room for it. */
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || active.data.current?.type !== 'card') {
      return;
    }

    const from = findColumn(active.id);
    const to = findColumn(over.id);

    if (!from || !to || from.category.id === to.category.id) {
      return;
    }

    const card = from.tickets.find(({ id }) => id === active.id);

    if (!card) {
      return;
    }

    const overIndex = to.tickets.findIndex(({ id }) => id === over.id);
    const index = overIndex === -1 ? to.tickets.length : overIndex;

    setColumns(
      columns.map((column) => {
        if (column.category.id === from.category.id) {
          return { ...column, tickets: column.tickets.filter(({ id }) => id !== active.id) };
        }

        if (column.category.id === to.category.id) {
          const tickets = [...column.tickets];

          tickets.splice(index, 0, { ...card, categoryId: to.category.id });

          return { ...column, tickets };
        }

        return column;
      }),
    );
  }

  async function saveMove(id: string, next: Column[], fallback: Column[]) {
    const column = next.find(({ tickets }) => tickets.some((ticket) => ticket.id === id));

    if (!column) {
      return;
    }

    const index = column.tickets.findIndex((ticket) => ticket.id === id);
    const { data } = await ticketTypesControllerMove({
      client: browserApi,
      path: { ...path, ticketTypeId: id },
      body: {
        categoryId: column.category.id,
        beforeTicketTypeId: column.tickets[index + 1]?.id ?? null,
      },
    }).catch(() => ({ data: undefined }));

    if (!data) {
      setColumns(fallback);
      toast.danger(UNSAVED);
    }
  }

  async function saveColumnOrder(next: Column[], fallback: Column[]) {
    const { data } = await ticketCategoriesControllerReorder({
      client: browserApi,
      path,
      body: { categoryIds: next.map(({ category }) => category.id) },
    }).catch(() => ({ data: undefined }));

    if (!data) {
      setColumns(fallback);
      toast.danger(UNSAVED);
    }
  }

  function commitMove(id: string, next: Column[], fallback: Column[]) {
    setColumns(next);
    enqueueSave(() => saveMove(id, next, fallback));
  }

  function commitColumnOrder(next: Column[], fallback: Column[]) {
    setColumns(next);
    enqueueSave(() => saveColumnOrder(next, fallback));
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setDragged(null);

    if (!over) {
      setColumns(beforeDrag.current);
      return;
    }

    if (active.data.current?.type === 'column') {
      const from = columns.findIndex(({ category }) => category.id === active.id);
      const to = columns.findIndex(({ category }) => category.id === over.id);

      if (from !== -1 && to !== -1 && from !== to) {
        commitColumnOrder(arrayMove(columns, from, to), beforeDrag.current);
      }

      return;
    }

    const column = findColumn(active.id);

    if (!column) {
      return;
    }

    const from = column.tickets.findIndex(({ id }) => id === active.id);
    const to = column.tickets.findIndex(({ id }) => id === over.id);
    const next =
      to === -1 || from === to
        ? columns
        : columns.map((entry) =>
            entry === column ? { ...entry, tickets: arrayMove(entry.tickets, from, to) } : entry,
          );
    const before = beforeDrag.current.find(({ tickets }) =>
      tickets.some(({ id }) => id === active.id),
    );
    const unchanged =
      next === columns &&
      before?.category.id === column.category.id &&
      before.tickets.findIndex(({ id }) => id === active.id) === from;

    if (unchanged) {
      setColumns(next);
    } else {
      commitMove(String(active.id), next, beforeDrag.current);
    }
  }

  /** Arrow keys on a card's handle: up and down within the column, left and right across. */
  function onCardKey(event: KeyboardEvent, ticket: BoardTicket) {
    const from = columns.findIndex(({ category }) => category.id === ticket.categoryId);
    const column = columns[from];
    const index = column?.tickets.findIndex(({ id }) => id === ticket.id) ?? -1;
    const steps: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    const step = steps[event.key];

    if (!column || !step) {
      return;
    }

    event.preventDefault();

    const [across, along] = step;
    const target = columns[from + across];

    if (!target || index + along < 0 || index + along >= column.tickets.length) {
      return;
    }

    const next = columns.map((entry) => {
      if (across === 0 && entry === column) {
        return { ...entry, tickets: arrayMove(entry.tickets, index, index + along) };
      }

      if (entry === column) {
        return { ...entry, tickets: entry.tickets.filter(({ id }) => id !== ticket.id) };
      }

      if (entry === target) {
        const tickets = [...entry.tickets];

        tickets.splice(index, 0, { ...ticket, categoryId: entry.category.id });

        return { ...entry, tickets };
      }

      return entry;
    });
    const placed = next
      .find(({ tickets }) => tickets.some(({ id }) => id === ticket.id))
      ?.tickets.findIndex(({ id }) => id === ticket.id);

    commitMove(ticket.id, next, columns);
    setAnnouncement(
      `${ticket.name} moved to position ${String((placed ?? 0) + 1)} in ${target.category.name}.`,
    );
    focusHandle(ticket.id);
  }

  function onColumnKey(event: KeyboardEvent, column: Column) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

    if (!step) {
      return;
    }

    event.preventDefault();

    const from = columns.findIndex(({ category }) => category.id === column.category.id);
    const to = from + step;

    if (to < 0 || to >= columns.length) {
      return;
    }

    commitColumnOrder(arrayMove(columns, from, to), columns);
    setAnnouncement(`${column.category.name} moved to position ${String(to + 1)}.`);
    focusHandle(column.category.id);
  }

  async function act(run: () => Promise<{ data?: unknown }>, success: string) {
    const { data } = await run().catch(() => ({ data: undefined }));

    if (data === undefined) {
      toast.danger("We couldn't reach the server. Nothing has changed.");
      return;
    }

    toast.success(success);
    router.refresh();
  }

  const setStatus = (ticket: BoardTicket, status: TicketStatus, success: string) =>
    act(
      () =>
        ticketTypesControllerSetStatus({
          client: browserApi,
          path: { ...path, ticketTypeId: ticket.id },
          body: { status },
        }),
      success,
    );

  function moveTo(ticket: BoardTicket, categoryId: string) {
    beforeDrag.current = columns;

    const next = columns.map((column) => ({
      ...column,
      tickets:
        column.category.id === categoryId
          ? [...column.tickets.filter(({ id }) => id !== ticket.id), { ...ticket, categoryId }]
          : column.tickets.filter(({ id }) => id !== ticket.id),
    }));

    commitMove(ticket.id, next, beforeDrag.current);
  }

  function onCardAction(ticket: BoardTicket, category: CategoryView, key: string | number) {
    const action = String(key);

    if (action === 'edit') {
      setPanel({ kind: 'ticket', category, ticket });
    } else if (action === 'duplicate') {
      void act(
        () =>
          ticketTypesControllerDuplicate({
            client: browserApi,
            path: { ...path, ticketTypeId: ticket.id },
          }),
        'Copied as a draft',
      );
    } else if (action === 'pause') {
      void setStatus(ticket, 'PAUSED', 'Sales paused');
    } else if (action === 'activate') {
      void setStatus(ticket, 'ACTIVE', 'Ticket is live');
    } else if (action === 'archive') {
      void setStatus(ticket, 'ARCHIVED', 'Ticket archived');
    } else if (action.startsWith('move:')) {
      moveTo(ticket, action.slice('move:'.length));
    }
  }

  function onColumnAction(column: Column, key: string | number) {
    if (key === 'rename') {
      setPanel({ kind: 'category', category: column.category });
    } else if (key === 'remove') {
      void act(async () => {
        const { response } = await ticketCategoriesControllerRemove({
          client: browserApi,
          path: { ...path, categoryId: column.category.id },
        });

        return { data: response?.ok ? true : undefined };
      }, 'Category removed');
    }
  }

  async function addStarter(starter: CategoryStarter) {
    await act(
      () => ticketCategoriesControllerAddStarter({ client: browserApi, path, body: { starter } }),
      'Categories added',
    );
  }

  const allTickets = columns.flatMap(({ tickets }) => tickets);

  if (columns.length === 0) {
    return (
      <EmptyStateRoot className="flex flex-col items-center gap-4 rounded-3xl border border-separator px-6 py-12 text-center">
        <div className="flex flex-col gap-1">
          <Heading level={1} className="text-lg">
            {canEdit ? 'How do you want to sell this event?' : 'No tickets yet'}
          </Heading>
          {canEdit && (
            <Paragraph size="sm" className="text-muted">
              Categories group what you sell, on this board and on your event page.
            </Paragraph>
          )}
        </div>
        {canEdit && (
          <div className="flex flex-wrap justify-center gap-2">
            {(Object.keys(CATEGORY_STARTERS) as CategoryStarter[]).map((starter) => (
              <Button key={starter} variant="secondary" onPress={() => void addStarter(starter)}>
                {STARTER_LABELS[starter]}
              </Button>
            ))}
            <Button
              variant="ghost"
              onPress={() => {
                setPanel({ kind: 'category' });
              }}
            >
              Start from scratch
            </Button>
          </div>
        )}
        {panel?.kind === 'category' && (
          <CategoryDialog
            organizationId={organizationId}
            eventId={event.id}
            onClose={() => {
              setPanel(null);
            }}
          />
        )}
      </EmptyStateRoot>
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-1">
            <Heading level={1} className="text-lg leading-tight">
              Tickets
            </Heading>
            <FeeInfo feeMode={event.feeMode} />
          </div>
          <BoardSummary tickets={allTickets} />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SearchField aria-label="Search tickets" value={query} onChange={setQuery}>
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input className="w-48" placeholder="Search tickets" />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <Select
            aria-label="Filter by status"
            className="w-44"
            value={stateFilter}
            onChange={(value) => {
              setStateFilter(String(value));
            }}
          >
            <Select.Trigger>
              <Select.Value />
              <Select.Indicator />
            </Select.Trigger>
            <Select.Popover>
              <ListBox>
                <ListBox.Item id={SHOWN_BY_DEFAULT} textValue="All tickets">
                  All tickets
                  <ListBox.ItemIndicator />
                </ListBox.Item>
                {(Object.keys(TICKET_SALES_STATE_LABELS) as TicketSalesState[]).map((state) => (
                  <ListBox.Item key={state} id={state} textValue={TICKET_SALES_STATE_LABELS[state]}>
                    {TICKET_SALES_STATE_LABELS[state]}
                    <ListBox.ItemIndicator />
                  </ListBox.Item>
                ))}
              </ListBox>
            </Select.Popover>
          </Select>
          {canEdit && (
            <Button
              variant="secondary"
              onPress={() => {
                setPanel({ kind: 'category' });
              }}
            >
              <Plus aria-hidden />
              Add category
            </Button>
          )}
        </div>
      </div>

      <div aria-live="polite" className="sr-only" data-testid="board-announcement">
        {announcement}
      </div>

      {isFiltered && canEdit && (
        <Paragraph size="sm" className="text-muted">
          Clear the search and filter to drag tickets.
        </Paragraph>
      )}

      <DndContext
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable: 'Use the arrow keys to move this. Each move is saved straight away.',
          },
        }}
        collisionDetection={detectCollisions}
        id="ticket-board"
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        sensors={sensors}
        onDragCancel={() => {
          setDragged(null);
          setColumns(beforeDrag.current);
        }}
        onDragEnd={onDragEnd}
        onDragOver={onDragOver}
        onDragStart={onDragStart}
      >
        <div className="flex min-h-0 flex-1 snap-x gap-3 overflow-x-auto pb-1">
          <SortableContext
            items={columns.map(({ category }) => category.id)}
            strategy={horizontalListSortingStrategy}
          >
            {visible.map((column) => (
              <SortableColumn
                key={column.category.id}
                canEdit={canEdit}
                column={column}
                isDragDisabled={isDragDisabled}
                menu={
                  canEdit && (
                    <DropdownRoot>
                      <Button
                        isIconOnly
                        aria-label={`${column.category.name} options`}
                        size="sm"
                        variant="ghost"
                      >
                        <Ellipsis aria-hidden />
                      </Button>
                      <DropdownPopover>
                        <DropdownMenu
                          aria-label={`${column.category.name} options`}
                          disabledKeys={column.tickets.length > 0 ? ['remove'] : []}
                          onAction={(key) => {
                            onColumnAction(column, key);
                          }}
                        >
                          <DropdownItem id="rename" textValue="Edit category">
                            <Label>Edit category</Label>
                          </DropdownItem>
                          <DropdownItem id="remove" textValue="Remove category" variant="danger">
                            <Label>
                              {column.tickets.length > 0
                                ? 'Move its tickets to remove'
                                : 'Remove category'}
                            </Label>
                          </DropdownItem>
                        </DropdownMenu>
                      </DropdownPopover>
                    </DropdownRoot>
                  )
                }
                onAdd={() => {
                  setPanel({ kind: 'ticket', category: column.category });
                }}
                onHandleKeyDown={(keyEvent) => {
                  onColumnKey(keyEvent, column);
                }}
              >
                {column.tickets.length === 0 && (
                  <Paragraph size="sm" className="px-3 py-6 text-center text-muted">
                    {isFiltered ? 'Nothing matches here.' : 'Nothing here yet.'}
                  </Paragraph>
                )}
                {column.tickets.map((ticket) => (
                  <SortableCard
                    key={ticket.id}
                    isDragDisabled={isDragDisabled}
                    ticket={ticket}
                    onHandleKeyDown={(keyEvent) => {
                      onCardKey(keyEvent, ticket);
                    }}
                    menu={
                      canEdit && (
                        <div className={REVEAL_ON_CARD}>
                          <DropdownRoot>
                            <Button
                              isIconOnly
                              aria-label={`${ticket.name} actions`}
                              size="sm"
                              variant="ghost"
                            >
                              <Ellipsis aria-hidden />
                            </Button>
                            <DropdownPopover>
                              <DropdownMenu
                                aria-label={`${ticket.name} actions`}
                                onAction={(key) => {
                                  onCardAction(ticket, column.category, key);
                                }}
                              >
                                <DropdownSection>
                                  <DropdownItem id="edit" textValue="Edit">
                                    <Label>Edit</Label>
                                  </DropdownItem>
                                  <DropdownItem id="duplicate" textValue="Duplicate">
                                    <Label>Duplicate</Label>
                                  </DropdownItem>
                                  {ticket.status === 'ACTIVE' && (
                                    <DropdownItem id="pause" textValue="Pause sales">
                                      <Label>Pause sales</Label>
                                    </DropdownItem>
                                  )}
                                  {ticket.status !== 'ACTIVE' && (
                                    <DropdownItem id="activate" textValue="Make live">
                                      <Label>Make live</Label>
                                    </DropdownItem>
                                  )}
                                  {ticket.status !== 'ARCHIVED' && (
                                    <DropdownItem id="archive" textValue="Archive" variant="danger">
                                      <Label>Archive</Label>
                                    </DropdownItem>
                                  )}
                                </DropdownSection>
                                {columns.length > 1 ? (
                                  <DropdownSection>
                                    <Header>Move to</Header>
                                    {columns
                                      .filter(({ category }) => category.id !== ticket.categoryId)
                                      .map(({ category }) => (
                                        <DropdownItem
                                          key={category.id}
                                          id={`move:${category.id}`}
                                          textValue={category.name}
                                        >
                                          <Label>{category.name}</Label>
                                        </DropdownItem>
                                      ))}
                                  </DropdownSection>
                                ) : null}
                              </DropdownMenu>
                            </DropdownPopover>
                          </DropdownRoot>
                        </div>
                      )
                    }
                  />
                ))}
              </SortableColumn>
            ))}
          </SortableContext>
        </div>

        <DragOverlay>
          {dragged?.type === 'card' && <TicketCard isOverlay ticket={dragged.ticket} />}
          {dragged?.type === 'column' && (
            <Card className="w-80 rotate-1 cursor-grabbing p-3 shadow-xl">
              <Card.Title className="text-sm">{dragged.column.category.name}</Card.Title>
              <Paragraph size="sm" className="text-muted">
                {dragged.column.tickets.length} tickets
              </Paragraph>
            </Card>
          )}
        </DragOverlay>
      </DndContext>

      {panel?.kind === 'category' && (
        <CategoryDialog
          organizationId={organizationId}
          eventId={event.id}
          category={panel.category}
          onClose={() => {
            setPanel(null);
          }}
        />
      )}
      {panel?.kind === 'ticket' && (
        <TicketDrawer
          organizationId={organizationId}
          event={event}
          category={panel.category}
          pools={pools}
          optionGroups={optionGroups}
          ticketTypes={allTickets}
          ticket={panel.ticket}
          onClose={() => {
            setPanel(null);
          }}
        />
      )}
    </div>
  );
}
