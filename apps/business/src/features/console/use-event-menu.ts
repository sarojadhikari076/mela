import type { PlatformEvent } from '@mela/contracts';
import { showMenu } from '@mela/native/action-menu';
import type { IconName } from '@mela/native/ui/icon';
import type { RowAction } from '@mela/native/ui/row-actions';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';

import { WEB_URL } from '../../lib/config';
import { useCurrentSession } from '../../shared/session';

import { listingActions, type ConsoleAction } from './console-actions';
import { useConsoleAction } from './use-console-action';

/** The symbol each listing action wears in a long-press menu. */
const LISTING_ICONS: Partial<Record<ConsoleAction, IconName>> = {
  list: 'check',
  unlist: 'close',
  takeDown: 'alert',
  restore: 'undo',
};

/**
 * What can be done to an event in the console (decision 1029), wherever it's listed: its page in
 * the browser, and for an admin, listing it, not, or taking it down. The tap's menu and a row's
 * long press (decision 1082) both read this.
 */
export function useEventActions() {
  const { user } = useCurrentSession();
  const { item } = useConsoleAction();
  const isAdmin = user?.platformRole === 'ADMIN';

  return (event: PlatformEvent): RowAction[] => [
    {
      label: 'Open its page',
      icon: 'external',
      onPress: () => {
        void openBrowserAsync(`${WEB_URL}/e/${event.slug}`, {
          presentationStyle: WebBrowserPresentationStyle.PAGE_SHEET,
        });
      },
    },
    ...(isAdmin
      ? listingActions(event).map((action) => ({
          ...item(action, { id: event.id, subject: event.name }),
          icon: LISTING_ICONS[action] ?? 'edit',
        }))
      : []),
  ];
}

/**
 * An event's menu in the console, wherever it's listed: its actions, with why a takedown happened
 * above them.
 */
export function useEventMenu() {
  const actionsOf = useEventActions();

  return (event: PlatformEvent) => {
    showMenu({
      title: event.name,
      message: event.takedownReason ?? undefined,
      cancel: 'Close',
      actions: actionsOf(event),
    });
  };
}
