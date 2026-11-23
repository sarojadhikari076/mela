/**
 * Buyers sign in on the storefront (decision 1046, reworking 733). The browser calls each Next
 * app's own `/v1`, which its proxy sends on to the API, naming itself in this header over
 * whatever the browser sent. The API reads a storefront session only on a call the storefront
 * sent on, so a script on the storefront's site, which shares the dashboard's, can never borrow an
 * organiser's session, and the storefront's session reaches the buyer's own account and nothing
 * else.
 */
export const PROXIED_BY_HEADER = 'x-mela-via';

/** The Next apps that proxy `/v1` on: the storefront, the dashboard and the web door. */
export const PROXYING_APPS = ['web', 'dashboard', 'door'] as const;
export type ProxyingApp = (typeof PROXYING_APPS)[number];

/**
 * The storefront's own name for Better Auth's cookies. Locally every app is `localhost`, whose
 * cookies ignore the port, so with one name a buyer signing in on the storefront would sign the
 * dashboard in as them. Live, the two are different hosts, and the name keeps a cookie set for
 * the whole site from being read as either app's session.
 */
export const STOREFRONT_COOKIE_PREFIX = 'mela-shop.';

/**
 * Says only that this browser is signed in to the storefront, so a page served the same to
 * everyone can show Account rather than Sign in without asking the API. Never a key to anything:
 * the session itself stays `HttpOnly`.
 */
export const STOREFRONT_SIGNED_IN_COOKIE = `${STOREFRONT_COOKIE_PREFIX}signed-in`;
