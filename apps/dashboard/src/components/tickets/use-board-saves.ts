'use client';

import { toast } from '@heroui/react';
import {
  attempt,
  ticketCategoriesControllerReorder,
  ticketTypesControllerMove,
} from '@mela/api-client';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem, type Failure } from '../../lib/browser/use-problem';

import type { Column } from './board-columns';

export type UseBoardSavesArgs = {
  path: { orgId: string; eventId: string };
  setColumns: (columns: Column[]) => void;
};

export function useBoardSaves({ path, setColumns }: UseBoardSavesArgs) {
  const saves = useRef(Promise.resolve());
  const unsaved = useTranslations('tickets.toasts')('unsaved');
  const sayProblem = useProblem();
  // A request that never reached the server is said as the move being put back.
  const sayUnsaved = (failure: Failure) =>
    failure.code === null && failure.status === null ? unsaved : sayProblem(failure);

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
      unsaved,
    );

    if (!result.ok) {
      setColumns(fallback);
      toast.danger(sayUnsaved(result));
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
      unsaved,
    );

    if (!result.ok) {
      setColumns(fallback);
      toast.danger(sayUnsaved(result));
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
