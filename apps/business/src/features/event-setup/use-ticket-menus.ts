import {
  ticketCategoriesControllerRemove,
  ticketCategoriesControllerReorder,
  ticketTypesControllerDuplicate,
  ticketTypesControllerMove,
  ticketTypesControllerSetStatus,
} from '@mela/api-client';
import type { CategoryView, TicketTypeView } from '@mela/contracts';
import { showMenu, type MenuAction } from '@mela/native/action-menu';
import type { RowAction, RowMenu } from '@mela/native/ui/row-actions';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { api } from '../../shared/session';

import { useSetupCall } from './use-setup-call';

type MenusArgs = {
  organizationId: string;
  eventId: string;
  categories: readonly CategoryView[];
  tickets: readonly TicketTypeView[];
};

type Kit = {
  t: ReturnType<typeof useTranslations<'tickets'>>;
  words: ReturnType<typeof useTranslations<'eventSetup'>>;
  setup: ReturnType<typeof useSetupCall>;
  open: (params: Record<string, string>, pathname: '/event-ticket' | '/event-category') => void;
  path: { orgId: string; eventId: string };
};

/** Where a move up or down puts a ticket: before the one above it, or before the one two below. */
function beforeFor(list: readonly TicketTypeView[], index: number, direction: -1 | 1) {
  return direction === -1 ? (list[index - 1]?.id ?? null) : (list[index + 2]?.id ?? null);
}

/** A ticket's menu: edit, copy, pause or make live, move up, down or to a category, archive. */
function ticketActions(
  ticket: TicketTypeView,
  { categories, tickets }: MenusArgs,
  kit: Kit,
): RowAction[] {
  const { t, words, setup, open, path } = kit;
  const list = tickets.filter(({ categoryId }) => categoryId === ticket.categoryId);
  const index = list.findIndex(({ id }) => id === ticket.id);
  const ticketPath = { ...path, ticketTypeId: ticket.id };
  const send = (request: Parameters<Kit['setup']['call']>[0], done: string) => {
    void setup.call(request, { done, isLoud: true });
  };
  const move = (categoryId: string, beforeTicketTypeId: string | null) => {
    send(
      () =>
        ticketTypesControllerMove({
          client: api,
          path: ticketPath,
          body: { categoryId, beforeTicketTypeId },
        }),
      words('moved'),
    );
  };
  const live = ticket.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
  const actions: RowAction[] = [
    {
      label: t('menu.edit'),
      icon: 'edit',
      onPress: () => {
        open({ id: ticket.id }, '/event-ticket');
      },
    },
    {
      label: t('menu.duplicate'),
      icon: 'copy',
      onPress: () => {
        send(
          () => ticketTypesControllerDuplicate({ client: api, path: ticketPath }),
          t('toasts.copied'),
        );
      },
    },
    {
      label: live === 'PAUSED' ? t('menu.pause') : t('menu.activate'),
      icon: live === 'PAUSED' ? 'hold' : 'live',
      onPress: () => {
        send(
          () =>
            ticketTypesControllerSetStatus({
              client: api,
              path: ticketPath,
              body: { status: live },
            }),
          live === 'PAUSED' ? t('toasts.paused') : t('toasts.live'),
        );
      },
    },
  ];

  if (index > 0) {
    actions.push({
      label: words('moveUp'),
      icon: 'trendUp',
      onPress: () => {
        move(ticket.categoryId, beforeFor(list, index, -1));
      },
    });
  }

  if (index < list.length - 1) {
    actions.push({
      label: words('moveDown'),
      icon: 'trendDown',
      onPress: () => {
        move(ticket.categoryId, beforeFor(list, index, 1));
      },
    });
  }

  for (const category of categories.filter(({ id }) => id !== ticket.categoryId)) {
    actions.push({
      label: words('moveTo', { category: category.name }),
      icon: 'switch',
      onPress: () => {
        move(category.id, null);
      },
    });
  }

  actions.push({
    label: t('menu.archive'),
    icon: 'inbox',
    isDestructive: true,
    onPress: () => {
      setup.remove({
        title: words('removeTicketTitle', { name: ticket.name }),
        body: words('removeTicketBody'),
        yes: t('menu.archive'),
        done: t('toasts.archived'),
        request: () =>
          ticketTypesControllerSetStatus({
            client: api,
            path: ticketPath,
            body: { status: 'ARCHIVED' },
          }),
      });
    },
  });

  return actions;
}

/** A category's menu: add a ticket to it, edit it, move it, or remove it once it's empty. */
function categoryActions(category: CategoryView, { categories, tickets }: MenusArgs, kit: Kit) {
  const { t, words, setup, open, path } = kit;
  const index = categories.findIndex(({ id }) => id === category.id);
  const reorder = (to: number) => {
    const ids = categories.map(({ id }) => id).filter((id) => id !== category.id);

    ids.splice(to, 0, category.id);
    void setup.call(
      () => ticketCategoriesControllerReorder({ client: api, path, body: { categoryIds: ids } }),
      { done: words('moved'), isLoud: true },
    );
  };
  const actions: MenuAction[] = [
    {
      label: t('column.addTicket'),
      onPress: () => {
        open({ categoryId: category.id }, '/event-ticket');
      },
    },
    {
      label: t('column.edit'),
      onPress: () => {
        open({ id: category.id }, '/event-category');
      },
    },
  ];

  if (index > 0) {
    actions.push({
      label: words('moveUp'),
      onPress: () => {
        reorder(index - 1);
      },
    });
  }

  if (index < categories.length - 1) {
    actions.push({
      label: words('moveDown'),
      onPress: () => {
        reorder(index + 1);
      },
    });
  }

  // Only an empty category can go, as on the web: its tickets are moved first.
  if (!tickets.some(({ categoryId }) => categoryId === category.id)) {
    actions.push({
      label: t('column.remove'),
      isDestructive: true,
      onPress: () => {
        setup.remove({
          title: words('removeCategoryTitle', { name: category.name }),
          body: words('removeCategoryBody'),
          yes: t('column.remove'),
          done: t('toasts.categoryRemoved'),
          request: () =>
            ticketCategoriesControllerRemove({
              client: api,
              path: { ...path, categoryId: category.id },
            }),
        });
      },
    });
  }

  return actions;
}

/**
 * What a ticket's and a category's menus do on an event's Tickets (decision 1023): the web's
 * board, drag-free. A move up or down is a move before a neighbour; a category's order is sent
 * whole. Archiving a ticket and removing a category ask first.
 */
export function useTicketMenus(args: MenusArgs) {
  const t = useTranslations('tickets');
  const words = useTranslations('eventSetup');
  const router = useRouter();
  const setup = useSetupCall(args.organizationId, args.eventId);
  const kit: Kit = {
    t,
    words,
    setup,
    path: { orgId: args.organizationId, eventId: args.eventId },
    open: (params, pathname) => {
      router.push({ pathname, params: { eventId: args.eventId, ...params } });
    },
  };

  return {
    /** A ticket's menu as its row's long press (decision 1082): the same actions its ⋯ lists. */
    menuOf: (ticket: TicketTypeView): RowMenu => ({
      title: ticket.name,
      actions: ticketActions(ticket, args, kit),
      cancel: words('keep'),
    }),
    openTicket: (ticket: TicketTypeView) => {
      showMenu({
        title: ticket.name,
        actions: ticketActions(ticket, args, kit),
        cancel: words('keep'),
      });
    },
    openCategory: (category: CategoryView) => {
      showMenu({
        title: category.name,
        actions: categoryActions(category, args, kit),
        cancel: words('keep'),
      });
    },
  };
}
