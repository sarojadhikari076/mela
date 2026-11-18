'use client';

import { DndContext, DragOverlay, MeasuringStrategy } from '@dnd-kit/core';
import { horizontalListSortingStrategy, SortableContext } from '@dnd-kit/sortable';
import { Pencil, Ticket } from '@gravity-ui/icons';
import { Button, Card, Paragraph } from '@heroui/react';
import {
  CATEGORY_STARTERS,
  type CategoryStarter,
  type CategoryView,
  type EventView,
  type OptionGroupView,
  type PoolView,
} from '@mela/contracts';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { BoardTicket } from '../../lib/ticket-timing';

import { detectCollisions } from './board-columns';
import { BoardPanels, type OpenPanel } from './board-panels';
import { REVEAL_ON_CARD, SortableCard, SortableColumn } from './board-sortable';
import { BoardToolbar } from './board-toolbar';
import { CategoryDialog } from './category-dialog';
import { ColumnMenu } from './column-menu';
import { TicketCard } from './ticket-card';
import { TicketMenu } from './ticket-menu';
import { useBoardActions } from './use-board-actions';
import { useBoardFilter } from './use-board-filter';
import { useBoardMoves } from './use-board-moves';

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
  const path = { orgId: organizationId, eventId: event.id };
  const t = useTranslations('tickets');
  const moves = useBoardMoves(path, categories, ticketTypes);
  const { columns, dragged, sensors, announcement, announcements } = moves;
  const { onDragStart, onDragOver, onDragEnd, onCardKey, onColumnKey, moveTo } = moves;
  const [panel, setPanel] = useState<OpenPanel>(null);
  const { query, setQuery, stateFilter, setStateFilter, isFiltered, visible } =
    useBoardFilter(columns);
  const { onCardAction, onColumnAction, addStarter } = useBoardActions({ path, moveTo, setPanel });

  const isDragDisabled = !canEdit || isFiltered;

  const allTickets = columns.flatMap(({ tickets }) => tickets);

  if (columns.length === 0) {
    return (
      <>
        <EmptyState
          isFill
          icon={Ticket}
          size="lg"
          title={canEdit ? t('howToSell') : t('noTickets')}
          action={
            canEdit && (
              <>
                {(Object.keys(CATEGORY_STARTERS) as CategoryStarter[]).map((starter) => (
                  <Button
                    key={starter}
                    variant="secondary"
                    onPress={() => void addStarter(starter)}
                  >
                    {t(`starters.${starter}`)}
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  onPress={() => {
                    setPanel({ kind: 'category' });
                  }}
                >
                  <Pencil aria-hidden />
                  {t('startFromScratch')}
                </Button>
              </>
            )
          }
        >
          {canEdit && t('categoriesHint')}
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
      <BoardToolbar
        allTickets={allTickets}
        canEdit={canEdit}
        feeMode={event.feeMode}
        query={query}
        stateFilter={stateFilter}
        onAddCategory={() => {
          setPanel({ kind: 'category' });
        }}
        onQueryChange={setQuery}
        onStateFilterChange={setStateFilter}
      />

      <div aria-live="polite" className="sr-only" data-testid="board-announcement">
        {announcement}
      </div>

      {isFiltered && canEdit && (
        <Paragraph size="sm" className="text-muted">
          {t('clearToDrag')}
        </Paragraph>
      )}

      <DndContext
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable: t('dragInstructions'),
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
        {/*
          Columns side by side from 600px of board; below it, one list grouped by category. The
          container is this wrapper, not the board: containment would make it the drag overlay's
          containing block and put the overlay in the wrong place.
        */}
        <div className="@container/board flex min-h-0 flex-1 flex-col">
          <div
            data-board-scroller
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-1 @medium/board:snap-x @medium/board:flex-row @medium/board:overflow-x-auto @medium/board:overflow-y-hidden"
          >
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
                      <ColumnMenu
                        column={column}
                        onAction={(key) => {
                          onColumnAction(column, key);
                        }}
                      />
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
                        headingLevel="h4"
                        isDropTarget={!isFiltered}
                        isPlain={isFiltered}
                        size="sm"
                        title={isFiltered ? t('nothingMatches') : t('noTickets')}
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
        </div>

        <DragOverlay>
          {dragged?.type === 'card' && <TicketCard isOverlay ticket={dragged.ticket} />}
          {dragged?.type === 'column' && (
            <Card className="w-72 rotate-1 cursor-grabbing p-3 shadow-xl">
              <Card.Title className="text-sm">{dragged.column.category.name}</Card.Title>
              <Paragraph size="sm" className="text-muted">
                {t('overlayCount', { count: dragged.column.tickets.length })}
              </Paragraph>
            </Card>
          )}
        </DragOverlay>
      </DndContext>

      <BoardPanels
        allTickets={allTickets}
        canEdit={canEdit}
        event={event}
        optionGroups={optionGroups}
        organizationId={organizationId}
        panel={panel}
        pools={pools}
        setPanel={setPanel}
      />
    </div>
  );
}
