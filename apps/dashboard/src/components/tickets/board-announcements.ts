import type { Announcements } from '@dnd-kit/core';

import type { Column } from './board-columns';

export function boardAnnouncements(columns: Column[]): Announcements {
  const nameOf = (id: string | number): string => {
    const column = columns.find(({ category }) => category.id === id);
    const ticket = columns.flatMap(({ tickets }) => tickets).find((card) => card.id === id);

    return column?.category.name ?? ticket?.name ?? 'item';
  };

  return {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} is over ${nameOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} dropped on ${nameOf(over.id)}.`
        : `${nameOf(active.id)} dropped.`,
    onDragCancel: ({ active }) => `Cancelled. ${nameOf(active.id)} is back where it was.`,
  };
}
