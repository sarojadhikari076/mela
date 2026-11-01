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
