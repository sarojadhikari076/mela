import {
  closestCenter,
  closestCorners,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
} from '@dnd-kit/core';
import type { CategoryView } from '@ticketpulse/contracts';

import type { BoardTicket } from '../../lib/ticket-timing';

export type Column = { category: CategoryView; tickets: BoardTicket[] };

export function toColumns(categories: CategoryView[], tickets: BoardTicket[]): Column[] {
  return categories.map((category) => ({
    category,
    tickets: tickets.filter(({ categoryId }) => categoryId === category.id),
  }));
}

/** Cards only land on cards in the column under the pointer, and columns only on columns. */
export const detectCollisions: CollisionDetection = (args) => {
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
export function focusHandle(id: string) {
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>(`[data-handle="${id}"]`)?.focus();
  });
}
