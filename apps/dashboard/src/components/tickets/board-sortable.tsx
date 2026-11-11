'use client';

import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Grip, Plus } from '@gravity-ui/icons';
import { Button, Chip, Heading, Tooltip } from '@heroui/react';
import { useTranslations } from 'next-intl';
import type { KeyboardEvent, ReactNode } from 'react';

import type { BoardTicket } from '../../lib/ticket-timing';

import type { Column } from './board-columns';
import { TicketCard } from './ticket-card';

/**
 * Quiet until wanted on a device that can hover. Touch and keyboard users always get them. They
 * keep their space while hidden and sit at the end of the row, so nothing shifts or looks indented.
 */
export const REVEAL_ON_CARD =
  'pointer-fine:opacity-0 pointer-fine:group-hover/card:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:group-focus-within/card:opacity-100 transition-opacity';
const REVEAL_ON_COLUMN =
  'pointer-fine:opacity-0 pointer-fine:group-hover/column:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:group-focus-within/column:opacity-100 transition-opacity';

export type SortableCardProps = {
  ticket: BoardTicket;
  isDragDisabled: boolean;
  menu: ReactNode;
  onHandleKeyDown: (event: KeyboardEvent) => void;
  onOpen: () => void;
};

export function SortableCard({
  ticket,
  isDragDisabled,
  menu,
  onHandleKeyDown,
  onOpen,
}: SortableCardProps) {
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
  const t = useTranslations('tickets.card');

  return (
    <div
      ref={setNodeRef}
      className={`group/card hover:bg-default/50 ${isDragging ? 'opacity-40' : ''} ${isDragDisabled ? 'cursor-pointer' : 'cursor-pointer touch-manipulation'}`}
      data-testid={`ticket-${ticket.name}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...listeners}
    >
      <TicketCard
        ticket={ticket}
        onOpen={onOpen}
        controls={
          // Pulled into the row's padding, so a 32px button doesn't make the title's row taller.
          // Above the card's whole-card target, so pressing these doesn't open the ticket.
          <div className="relative z-10 -my-1.5 -mr-1.5 flex shrink-0 items-center">
            {!isDragDisabled && (
              // Plain, because dnd-kit's pointer listeners need the element React Aria's press handling would take.
              <button
                ref={setActivatorNodeRef}
                aria-label={t('reorder', { name: ticket.name })}
                // A bare 16px icon fails WCAG 2.2 2.5.8. 32px is the size of the menu button
                // beside it, which the row's `-my-1.5` already makes room for, so nothing moves.
                className={`flex size-8 shrink-0 cursor-grab items-center justify-center rounded text-muted focus-visible:outline-2 focus-visible:outline-focus ${REVEAL_ON_CARD}`}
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

export type SortableColumnProps = {
  column: Column;
  isDragDisabled: boolean;
  canEdit: boolean;
  children: ReactNode;
  menu: ReactNode;
  onAdd: () => void;
  onHandleKeyDown: (event: KeyboardEvent) => void;
};

export function SortableColumn({
  column,
  isDragDisabled,
  canEdit,
  children,
  menu,
  onAdd,
  onHandleKeyDown,
}: SortableColumnProps) {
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
  const t = useTranslations('tickets.column');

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
            // Plain, because dnd-kit's pointer listeners need the element React Aria's press handling would take.
            <button
              ref={setActivatorNodeRef}
              aria-label={t('reorder', { name: category.name })}
              // The only way to drag a column on a touch screen, so not a bare 16px icon. 32px is
              // the size of the menu and Add buttons beside it, inside this header's fixed 48px.
              className={`flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted focus-visible:outline-2 focus-visible:outline-focus ${REVEAL_ON_COLUMN}`}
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
          {canEdit && (
            <Tooltip delay={300}>
              <Button
                isIconOnly
                aria-label={t('addTicketTo', { name: category.name })}
                size="sm"
                variant="ghost"
                onPress={onAdd}
              >
                <Plus aria-hidden />
              </Button>
              <Tooltip.Content>{t('addTicket')}</Tooltip.Content>
            </Tooltip>
          )}
        </div>
      </header>

      <SortableContext
        id={category.id}
        items={tickets.map(({ id }) => id)}
        strategy={verticalListSortingStrategy}
      >
        {/*
          Only this part scrolls, so the title and the add button are always in reach. Only
          upwards and downwards is contained: sideways has to reach the board behind it.
        */}
        <div className="flex min-h-0 flex-1 flex-col divide-y divide-border overflow-y-auto overscroll-y-contain px-1">
          {children}
        </div>
      </SortableContext>
    </section>
  );
}

/** Pressing it opens it too, because a touch screen has no hover and doesn't count as focus. */
