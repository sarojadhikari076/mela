import type { Announcements } from '@dnd-kit/core';
import type { useTranslations } from 'next-intl';

import type { Column } from './board-columns';

/** The `tickets.announce` messages, from `useTranslations`. */
export type AnnounceWords = ReturnType<typeof useTranslations<'tickets.announce'>>;

/** What a screen reader hears as something is dragged, in the account's language. */
export function boardAnnouncements(columns: Column[], t: AnnounceWords): Announcements {
  const nameOf = (id: string | number): string => {
    const column = columns.find(({ category }) => category.id === id);
    const ticket = columns.flatMap(({ tickets }) => tickets).find((card) => card.id === id);

    return column?.category.name ?? ticket?.name ?? t('item');
  };

  return {
    onDragStart: ({ active }) => t('pickedUp', { name: nameOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? t('over', { active: nameOf(active.id), over: nameOf(over.id) }) : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? t('droppedOn', { active: nameOf(active.id), over: nameOf(over.id) })
        : t('dropped', { active: nameOf(active.id) }),
    onDragCancel: ({ active }) => t('cancelled', { active: nameOf(active.id) }),
  };
}
