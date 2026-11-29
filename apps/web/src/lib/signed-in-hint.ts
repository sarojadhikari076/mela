import { STOREFRONT_SIGNED_IN_COOKIE } from '@mela/contracts';

/**
 * What the header needs to know about signing in, apart from `buyer-auth`. The header is on every
 * page, and `buyer-auth` builds Zod schemas when it loads, so importing it from there put Zod in
 * every page's shared JavaScript, 49 KB over doc 11's baseline (decision 1141).
 */

/** Said on the window when a call may have signed this browser in or out, for the header. */
export const SIGNED_IN_CHANGED = 'mela:signed-in-changed';

/**
 * Whether this browser holds the storefront's session, from the hint the API sets beside it
 * (decision 1046). Only a guess for the header: the session itself decides what opens.
 */
export function hasSignedInHint(cookies: string): boolean {
  return cookies.split(';').some((pair) => pair.trim() === `${STOREFRONT_SIGNED_IN_COOKIE}=1`);
}
