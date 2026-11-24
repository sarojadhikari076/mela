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
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import type { BoardTicket } from '../../lib/ticket-timing';
import type { ConfirmDialogProps } from '../../shared/confirm-dialog';

import type { Column } from './board-columns';
import type { OpenPanel } from './board-panels';

/** The menu action waiting for its "are you sure". */
type BoardConfirm = { kind: 'archive'; ticket: BoardTicket } | { kind: 'remove'; column: Column };

export type UseBoardActionsArgs = {
  path: { orgId: string; eventId: string };
  moveTo: (ticket: BoardTicket, categoryId: string) => void;
  setPanel: (panel: OpenPanel) => void;
};

/** What a card's and a column's menus do, and the starter categories. */
export function useBoardActions({ path, moveTo, setPanel }: UseBoardActionsArgs) {
  const router = useRouter();
  const t = useTranslations('tickets.toasts');
  const sayProblem = useProblem();

  const words = useTranslations('tickets.confirm');
  const [confirming, setConfirming] = useState<BoardConfirm | null>(null);

  /** What went wrong, in the API's own words, or null once it's done and the board reloads. */
  async function run(call: Parameters<typeof attempt>[0], success: string): Promise<string | null> {
    const result = await attempt(call);

    if (!result.ok) {
      return sayProblem(result);
    }

    toast.success(success);
    router.refresh();

    return null;
  }

  /** A refusal is shown in the API's own words, and only silence is called unreachable. */
  async function act(call: Parameters<typeof attempt>[0], success: string) {
    const failure = await run(call, success);

    if (failure) {
      toast.danger(failure);
    }
  }

  const statusCall = (ticket: BoardTicket, status: TicketStatus) => () =>
    ticketTypesControllerSetStatus({
      client: browserApi,
      path: { ...path, ticketTypeId: ticket.id },
      body: { status },
    });
  const setStatus = (ticket: BoardTicket, status: TicketStatus, success: string) =>
    act(statusCall(ticket, status), success);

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
        t('copied'),
      );
    } else if (action === 'pause') {
      void setStatus(ticket, 'PAUSED', t('paused'));
    } else if (action === 'activate') {
      void setStatus(ticket, 'ACTIVE', t('live'));
    } else if (action === 'archive') {
      setConfirming({ kind: 'archive', ticket });
    } else if (action.startsWith('move:')) {
      moveTo(ticket, action.slice('move:'.length));
    }
  }

  function onColumnAction(column: Column, key: string | number) {
    if (key === 'rename') {
      setPanel({ kind: 'category', category: column.category });
    } else if (key === 'remove') {
      setConfirming({ kind: 'remove', column });
    }
  }

  async function addStarter(starter: CategoryStarter) {
    await act(
      () => ticketCategoriesControllerAddStarter({ client: browserApi, path, body: { starter } }),
      t('categoriesAdded'),
    );
  }

  const close = () => {
    setConfirming(null);
  };

  /**
   * Archiving stops a ticket selling at once, and a removed category doesn't come back, so both
   * are asked first (decision 1069), as every other removal on the dashboard is.
   */
  const confirm: ConfirmDialogProps | null =
    confirming?.kind === 'archive'
      ? {
          title: words('archiveTitle', { name: confirming.ticket.name }),
          body: words('archiveBody'),
          confirm: words('archive'),
          onConfirm: () => run(statusCall(confirming.ticket, 'ARCHIVED'), t('archived')),
          onClose: close,
        }
      : confirming?.kind === 'remove'
        ? {
            title: words('removeTitle', { name: confirming.column.category.name }),
            body: words('removeBody'),
            confirm: words('remove'),
            onConfirm: () =>
              run(
                () =>
                  ticketCategoriesControllerRemove({
                    client: browserApi,
                    path: { ...path, categoryId: confirming.column.category.id },
                  }),
                t('categoryRemoved'),
              ),
            onClose: close,
          }
        : null;

  return { onCardAction, onColumnAction, addStarter, confirm };
}
