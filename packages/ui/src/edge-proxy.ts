import { PROXIED_BY_HEADER, type ProxyingApp } from '@mela/contracts';

/**
 * What each Next app adds when it proxies `/v1` on to the API (decision 589). The browser calls
 * the app's own origin and Next sends the call on, so to the API every buyer arrives from the
 * app's host. This header proves a call took that route, which lets the API count it by the
 * browser's address. The API has the same name in `core/http/client-address.ts`.
 */
export const EDGE_SECRET_HEADER = 'x-mela-edge-secret';

export function isApiPath(pathname: string): boolean {
  return pathname.startsWith('/v1/');
}

/**
 * The request's headers with the secret set, or with nothing set where there is no secret, as in
 * local development, and the app that sent the call on named in `x-mela-via` (decision 1046).
 * Whatever the browser sent under either name is dropped first, so a browser can't pass a call
 * through one app's proxy as another's.
 */
export function vouchedHeaders(
  incoming: Headers,
  secret: string | undefined,
  app: ProxyingApp,
): Headers {
  const headers = new Headers(incoming);

  headers.delete(EDGE_SECRET_HEADER);
  headers.set(PROXIED_BY_HEADER, app);

  if (secret) {
    headers.set(EDGE_SECRET_HEADER, secret);
  }

  return headers;
}
