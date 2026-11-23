import type { PlatformEvent } from '@mela/contracts';
import { openBrowserAsync, WebBrowserPresentationStyle } from 'expo-web-browser';

import { WEB_URL } from '../../lib/config';
import { showMenu } from '../../shared/action-menu';
import { useCurrentSession } from '../../shared/session';

import { listingActions } from './console-actions';
import { useConsoleAction } from './use-console-action';

/**
 * An event's menu in the console (decision 1029), wherever it's listed: its page in the browser,
 * and for an admin, listing it, not, or taking it down, with why a takedown happened above.
 */
export function useEventMenu() {
  const { user } = useCurrentSession();
  const { item } = useConsoleAction();
  const isAdmin = user?.platformRole === 'ADMIN';

  return (event: PlatformEvent) => {
    showMenu({
      title: event.name,
      message: event.takedownReason ?? undefined,
      cancel: 'Close',
      actions: [
        {
          label: 'Open its page',
          onPress: () => {
            void openBrowserAsync(`${WEB_URL}/e/${event.slug}`, {
              presentationStyle: WebBrowserPresentationStyle.PAGE_SHEET,
            });
          },
        },
        ...(isAdmin
          ? listingActions(event).map((action) =>
              item(action, { id: event.id, subject: event.name }),
            )
          : []),
      ],
    });
  };
}
