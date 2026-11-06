import { createApiClient } from '@ticketpulse/api-client';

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

const DEVICE_KEY = 'ticketpulse:device';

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
