import { createApiClient } from '@mela/api-client';
import type { CheckoutLineInput } from '@mela/contracts';

/** For client components. Buyers have no session, so a checkout's token proves who they are. */
export const browserApi = createApiClient({ baseUrl: process.env.NEXT_PUBLIC_API_URL ?? '' });

const tokenKey = (checkoutId: string) => `checkout:${checkoutId}`;

/** Per tab, and gone when it closes. Storage can be blocked, and then a reload starts again. */
export function saveCheckoutToken(checkoutId: string, token: string): void {
  try {
    sessionStorage.setItem(tokenKey(checkoutId), token);
  } catch {
    // The checkout still works until the page reloads.
  }
}

export function readCheckoutToken(checkoutId: string): string | null {
  try {
    return sessionStorage.getItem(tokenKey(checkoutId));
  } catch {
    return null;
  }
}

const linesKey = (checkoutId: string) => `checkout:${checkoutId}:lines`;

/**
 * The basket a checkout was made from, kept in the tab beside its token, so a hold that ends can
 * be taken again from the same tickets and answers (decision 865). Nothing here is a price: the
 * server prices the basket afresh when it is sent again.
 */
export function saveCheckoutLines(checkoutId: string, lines: readonly CheckoutLineInput[]): void {
  try {
    sessionStorage.setItem(linesKey(checkoutId), JSON.stringify(lines));
  } catch {
    // An ended hold then sends the buyer back to the event to choose again.
  }
}

/**
 * What the tab kept, unread: checkout parses it against the shared schema, which the event page
 * that saves it has no need to ship (doc 11's budget).
 */
export function readSavedLines(checkoutId: string): unknown {
  try {
    const saved = sessionStorage.getItem(linesKey(checkoutId));

    return saved === null ? null : JSON.parse(saved);
  } catch {
    return null;
  }
}

const DEVICE_KEY = 'mela:device';

/**
 * One key per browser, kept so a buyer's hold limit follows the device rather than the tab. Where
 * storage is blocked, every checkout looks like a new device, which only loosens the limit for
 * that browser; the address limit and the bot check are what catch a determined script (doc 07).
 */
export function deviceKey(): string {
  try {
    const stored = localStorage.getItem(DEVICE_KEY);

    if (stored) {
      return stored;
    }

    const made = crypto.randomUUID();

    localStorage.setItem(DEVICE_KEY, made);

    return made;
  } catch {
    return crypto.randomUUID();
  }
}
