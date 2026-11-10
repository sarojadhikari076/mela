'use client';

import { toast } from '@heroui/react';
import {
  attempt,
  ticketCategoriesControllerReorder,
  ticketTypesControllerMove,
} from '@mela/api-client';
import { useRef } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

import type { Column } from './board-columns';

const UNSAVED = "We couldn't save that, so it's back where it was.";

export type UseBoardSavesArgs = {
  path: { orgId: string; eventId: string };
  setColumns: (columns: Column[]) => void;
};

export function useBoardSaves({ path, setColumns }: UseBoardSavesArgs) {
  const saves = useRef(Promise.resolve());

  /** One at a time, so quick moves reach the server in the order they were made. */
  function enqueueSave(save: () => Promise<void>) {
    saves.current = saves.current.then(save);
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

  return { commitMove, commitColumnOrder };
}
