'use client';

import { toast } from '@heroui/react';
import {
  attempt,
  ticketCategoriesControllerAddStarter,
  ticketCategoriesControllerRemove,
  ticketTypesControllerDuplicate,
  ticketTypesControllerSetStatus,
} from '@mela/api-client';
import type { CategoryStarter, CategoryView, TicketStatus } from '@mela/contracts';
import { useRouter } from 'next/navigation';

import { browserApi } from '../../lib/browser/browser-api';
import type { BoardTicket } from '../../lib/ticket-timing';

import type { Column } from './board-columns';
import type { OpenPanel } from './board-panels';

export type UseBoardActionsArgs = {
  path: { orgId: string; eventId: string };
  moveTo: (ticket: BoardTicket, categoryId: string) => void;
  setPanel: (panel: OpenPanel) => void;
};

/** What a card's and a column's menus do, and the starter categories. */
export function useBoardActions({ path, moveTo, setPanel }: UseBoardActionsArgs) {
  const router = useRouter();

  /** A refusal is shown in the API's own words, and only silence is called unreachable. */
  async function act(run: Parameters<typeof attempt>[0], success: string) {
    const result = await attempt(run);

    if (!result.ok) {
      toast.danger(result.message);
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
      void act(
        () =>
          ticketCategoriesControllerRemove({
            client: browserApi,
            path: { ...path, categoryId: column.category.id },
          }),
        'Category removed',
      );
    }
  }

  async function addStarter(starter: CategoryStarter) {
    await act(
      () => ticketCategoriesControllerAddStarter({ client: browserApi, path, body: { starter } }),
      'Categories added',
    );
  }

  return { onCardAction, onColumnAction, addStarter };
}
