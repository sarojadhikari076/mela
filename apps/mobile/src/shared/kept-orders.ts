import { accountOrdersSchema, type AccountOrders } from '@mela/contracts';
import { keptValues, openAccountDatabase } from '@mela/native/vault';
import { useSyncExternalStore } from 'react';

/** An order as the account and Find my tickets give it, with its token (decision 1033). */
type AccountOrder = AccountOrders['orders'][number];

/**
 * Whose encrypted database keeps what Mela holds with nobody signed in (decision 1041): found
 * tickets, and the cache that opens their QR codes with no signal. Signing out of every account
 * deletes it with theirs, so the next person on the phone finds nothing.
 */
export const THIS_PHONE = 'this-phone';

const KEY = 'kept-orders';
const keptOrdersSchema = accountOrdersSchema.shape.orders;

let orders: readonly AccountOrder[] = [];
const listeners = new Set<() => void>();

function storage() {
  return keptValues(openAccountDatabase('mobile', THIS_PHONE));
}

function show(next: readonly AccountOrder[]): void {
  orders = next;

  for (const listener of listeners) {
    listener();
  }
}

/** Read once as the app opens; anything it can't read is let go rather than shown wrong. */
void storage()
  .getItem(KEY)
  .then((kept) => {
    const parsed = kept === null ? null : keptOrdersSchema.safeParse(JSON.parse(kept));

    if (parsed?.success === true) {
      show(parsed.data);
    }
  })
  .catch(() => undefined);

/**
 * Orders to keep on this phone, a newer token taking an older one's place: what Find my tickets
 * opened, and what was bought here without signing in, so they're in Tickets next time with no
 * code asked for again. Never sent anywhere.
 */
export function keepOrders(found: readonly AccountOrder[]): void {
  const codes = new Set(found.map(({ code }) => code));
  const next = [...found, ...orders.filter(({ code }) => !codes.has(code))];

  show(next);
  void storage().setItem(KEY, JSON.stringify(next));
}

/**
 * Signing out of every account deletes this phone's database with theirs (decision 994), so what
 * the app showed from it goes too.
 */
export function letGoOfKeptOrders(): void {
  show([]);
}

/** The orders kept on this phone, newest kept first. */
export function useKeptOrders(): readonly AccountOrder[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    () => orders,
  );
}
