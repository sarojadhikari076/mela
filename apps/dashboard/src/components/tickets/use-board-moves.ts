'use client';

import {
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { toast } from '@heroui/react';
import {
  attempt,
  ticketCategoriesControllerReorder,
  ticketTypesControllerMove,
} from '@mela/api-client';
import type { CategoryView } from '@mela/contracts';
import { useRef, useState, type KeyboardEvent } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import type { BoardTicket } from '../../lib/ticket-timing';

import { focusHandle, toColumns, type Column } from './board-columns';

const UNSAVED = "We couldn't save that, so it's back where it was.";

type Dragged = { type: 'card'; ticket: BoardTicket } | { type: 'column'; column: Column } | null;

type UseBoardMovesArgs = { orgId: string; eventId: string };

/**
 * Everything about moving things on the board: dragging, the keyboard and the "Move to" menu, each
 * shown straight away, then saved in order, and put back if the server refuses.
 */
export function useBoardMoves(
  path: UseBoardMovesArgs,
  categories: CategoryView[],
  ticketTypes: BoardTicket[],
) {
  const [columns, setColumns] = useState(() => toColumns(categories, ticketTypes));
  const [source, setSource] = useState({ categories, ticketTypes });
  const [dragged, setDragged] = useState<Dragged>(null);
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
    const result = await attempt(
      () =>
        ticketTypesControllerMove({
          client: browserApi,
          path: { ...path, ticketTypeId: id },
          body: {
            categoryId: column.category.id,
            beforeTicketTypeId: column.tickets[index + 1]?.id ?? null,
          },
        }),
      UNSAVED,
    );

    if (!result.ok) {
      setColumns(fallback);
      toast.danger(result.message);
    }
  }

  async function saveColumnOrder(next: Column[], fallback: Column[]) {
    const result = await attempt(
      () =>
        ticketCategoriesControllerReorder({
          client: browserApi,
          path,
          body: { categoryIds: next.map(({ category }) => category.id) },
        }),
      UNSAVED,
    );

    if (!result.ok) {
      setColumns(fallback);
      toast.danger(result.message);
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

  return {
    columns,
    dragged,
    sensors,
    announcement,
    announcements,
    onDragStart,
    onDragOver,
    onDragEnd,
    onCardKey,
    onColumnKey,
    moveTo,
    onDragCancel: () => {
      setDragged(null);
      setColumns(beforeDrag.current);
    },
  };
}
