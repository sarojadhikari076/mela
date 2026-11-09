'use client';

import { DndContext, DragOverlay, MeasuringStrategy } from '@dnd-kit/core';
import { horizontalListSortingStrategy, SortableContext } from '@dnd-kit/sortable';
import { Ellipsis, Magnifier, Pencil, Plus, Ticket, TrashBin } from '@gravity-ui/icons';
import {
  Button,
  Card,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Heading,
  Label,
  ListBox,
  Paragraph,
  SearchField,
  Select,
  toast,
} from '@heroui/react';
import {
  ticketCategoriesControllerAddStarter,
  ticketCategoriesControllerRemove,
  ticketTypesControllerDuplicate,
  ticketTypesControllerSetStatus,
} from '@mela/api-client';
import {
  CATEGORY_STARTERS,
  type CategoryStarter,
  type CategoryView,
  type EventView,
  type OptionGroupView,
  type PoolView,
  type TicketSalesState,
  type TicketStatus,
} from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { TICKET_SALES_STATE_LABELS } from '../../lib/labels/ticket-labels';
import type { BoardTicket } from '../../lib/ticket-timing';

import { detectCollisions, type Column } from './board-columns';
import { BoardSummary, FeeInfo } from './board-header';
import { REVEAL_ON_CARD, SortableCard, SortableColumn } from './board-sortable';
import { CategoryDialog } from './category-dialog';
import { TicketCard } from './ticket-card';
import { TicketDetailsDrawer } from './ticket-details-drawer';
import { TicketDrawer } from './ticket-drawer';
import { TicketMenu } from './ticket-menu';
import { useBoardMoves } from './use-board-moves';

type OpenPanel =
  | { kind: 'category'; category?: CategoryView }
  | { kind: 'ticket'; category: CategoryView; ticket?: BoardTicket }
  | { kind: 'details'; category: CategoryView; ticket: BoardTicket }
  | null;

const SHOWN_BY_DEFAULT = 'ACTIVE_ONLY';

const STARTER_LABELS: Record<CategoryStarter, string> = {
  FESTIVAL: 'Festival',
  GIG: 'Gig or club night',
  CONFERENCE: 'Conference',
};

export type TicketBoardProps = {
  organizationId: string;
  event: EventView;
  categories: CategoryView[];
  pools: PoolView[];
  optionGroups: OptionGroupView[];
  ticketTypes: BoardTicket[];
  canEdit: boolean;
};

export function TicketBoard({
  organizationId,
  event,
  categories,
  pools,
  optionGroups,
  ticketTypes,
  canEdit,
}: TicketBoardProps) {
  const router = useRouter();
  const path = { orgId: organizationId, eventId: event.id };
  const moves = useBoardMoves(path, categories, ticketTypes);
  const { columns, dragged, sensors, announcement, announcements } = moves;
  const { onDragStart, onDragOver, onDragEnd, onCardKey, onColumnKey, moveTo } = moves;
  const [panel, setPanel] = useState<OpenPanel>(null);
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState<string>(SHOWN_BY_DEFAULT);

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
      <>
        <EmptyState
          isFill
          icon={Ticket}
          size="lg"
          title={canEdit ? 'How do you want to sell this event?' : 'No tickets yet'}
          action={
            canEdit && (
              <>
                {(Object.keys(CATEGORY_STARTERS) as CategoryStarter[]).map((starter) => (
                  <Button
                    key={starter}
                    variant="secondary"
                    onPress={() => void addStarter(starter)}
                  >
                    {STARTER_LABELS[starter]}
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  onPress={() => {
                    setPanel({ kind: 'category' });
                  }}
                >
                  <Pencil aria-hidden />
                  Start from scratch
                </Button>
              </>
            )
          }
        >
          {canEdit && 'Categories group what you sell, on this board and on your event page.'}
        </EmptyState>
        {panel?.kind === 'category' && (
          <CategoryDialog
            organizationId={organizationId}
            eventId={event.id}
            onClose={() => {
              setPanel(null);
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      {/*
        Fixed widths put these on two rows on a phone: a 192px search, a 176px select and a 160px
        button is 528px of controls in 358px of screen. Each gives way by how much it can afford
        to -- the search shrinks and grows, the select takes a narrower width where "All tickets"
        still reads, and the button keeps its icon and hides its word, which stays the accessible
        name rather than disappearing. One row, measured at 320px. Doc 04, "Layout across devices".
      */}
      <div className="@container/board flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-1">
            <Heading level={1} className="text-lg leading-tight">
              Tickets
            </Heading>
            <FeeInfo feeMode={event.feeMode} />
          </div>
          <BoardSummary tickets={allTickets} />
        </div>
        <div className="flex w-full items-center gap-2 @medium/board:ml-auto @medium/board:w-auto">
          <SearchField
            aria-label="Search tickets"
            className="min-w-32 flex-1 @medium/board:flex-none"
            value={query}
            onChange={setQuery}
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input
                className="w-full @medium/board:w-48"
                placeholder="Search tickets"
              />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <Select
            aria-label="Filter by status"
            className="w-36 shrink-0 @medium/board:w-44"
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
              className="shrink-0"
              variant="secondary"
              onPress={() => {
                setPanel({ kind: 'category' });
              }}
            >
              <Plus aria-hidden />
              <span className="sr-only @medium/board:not-sr-only">Add category</span>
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
        onDragCancel={moves.onDragCancel}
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
                            <Pencil aria-hidden />
                            <Label>Edit category</Label>
                          </DropdownItem>
                          <DropdownItem id="remove" textValue="Remove category" variant="danger">
                            <TrashBin aria-hidden />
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
                  <div className="flex flex-1 items-center justify-center">
                    <EmptyState
                      isPlain
                      headingLevel="h3"
                      icon={isFiltered ? Magnifier : Ticket}
                      size="sm"
                      title={isFiltered ? 'Nothing matches here' : 'No tickets yet'}
                    />
                  </div>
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
                          <TicketMenu
                            otherCategories={columns
                              .map(({ category }) => category)
                              .filter(({ id }) => id !== ticket.categoryId)}
                            ticket={ticket}
                            onAction={(key) => {
                              onCardAction(ticket, column.category, key);
                            }}
                          />
                        </div>
                      )
                    }
                    onOpen={() => {
                      setPanel({ kind: 'details', category: column.category, ticket });
                    }}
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
      {panel?.kind === 'details' && (
        <TicketDetailsDrawer
          canEdit={canEdit}
          category={panel.category}
          eventId={event.id}
          eventSlug={event.slug}
          optionGroups={optionGroups}
          organizationId={organizationId}
          pools={pools}
          ticket={panel.ticket}
          tickets={allTickets}
          timeZone={event.timezone}
          onClose={() => {
            setPanel(null);
          }}
          onEdit={() => {
            setPanel({ ...panel, kind: 'ticket' });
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
