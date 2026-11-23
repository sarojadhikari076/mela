'use client';

import {
  accountControllerFamilySessions,
  accountControllerListContacts,
  accountControllerOrders,
} from '@mela/api-client';
import {
  accountContactListSchema,
  accountFamilySessionsSchema,
  accountOrdersSchema,
  type AccountContact,
  type AccountFamilySessions,
  type AccountOrders,
} from '@mela/contracts';
import { useCallback, useEffect, useState } from 'react';

import { browserApi } from '../../lib/browser-api';
import { readBuyerSession, type BuyerSession } from '../../lib/buyer-auth';

export type AccountData = {
  session: BuyerSession;
  contacts: AccountContact[];
  orders: AccountOrders['orders'];
  families: AccountFamilySessions['items'];
};

/** What the page shows: nothing yet, signed out, no answer, or the account. */
export type AccountLoaded =
  | { state: 'loading' }
  | { state: 'signedOut' }
  | { state: 'unreachable' }
  | { state: 'ready'; data: AccountData };

/** The account's own, each read through the storefront's session (decisions 1033, 1046). */
async function loadAccount(): Promise<AccountLoaded> {
  try {
    const session = await readBuyerSession();

    if (session === null) {
      return { state: 'signedOut' };
    }

    const [contacts, orders, families] = await Promise.all([
      accountControllerListContacts({ client: browserApi, throwOnError: true }),
      accountControllerOrders({ client: browserApi, throwOnError: true }),
      accountControllerFamilySessions({ client: browserApi, throwOnError: true }),
    ]);

    return {
      state: 'ready',
      data: {
        session,
        contacts: accountContactListSchema.parse(contacts.data).items,
        orders: accountOrdersSchema.parse(orders.data).orders,
        families: accountFamilySessionsSchema.parse(families.data).items,
      },
    };
  } catch {
    return { state: 'unreachable' };
  }
}

/**
 * The signed-in account, loaded in the browser so the page stays the same for everyone and is
 * cached as the rest of the storefront is. `reload` reads it again, after a change or a retry.
 */
export function useAccount() {
  const [loaded, setLoaded] = useState<AccountLoaded>({ state: 'loading' });
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let isCurrent = true;

    void loadAccount().then((next) => {
      if (isCurrent) {
        setLoaded(next);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [tries]);

  const reload = useCallback(() => {
    setTries((count) => count + 1);
  }, []);

  return { loaded, reload };
}
