import { melaAppPath, NATIVE_APP_SCHEMES } from '@mela/contracts';

const SCHEME = NATIVE_APP_SCHEMES.mobile;
const STOREFRONT_HOSTS = new Set(['melatickets.com', 'www.melatickets.com']);

/** A storefront address, from the web or by Mela's own scheme with the same path. */
function asStorefrontUrl(link: string): URL | null {
  const fromScheme = link.startsWith(`${SCHEME}://`);
  const address = fromScheme
    ? `https://melatickets.com/${link.slice(SCHEME.length + 3).replace(/^\/+/, '')}`
    : link;

  try {
    const url = new URL(address);

    return STOREFRONT_HOSTS.has(url.host) ? url : null;
  } catch {
    return null;
  }
}

/**
 * Where a link into Mela opens (decision 1040): a storefront page at the app's own screen for it,
 * an order with the token from its fragment. A storefront page Mela has no screen for opens
 * Discover; anything else, such as the app's own routes by its scheme or a development build's
 * link, opens as it came.
 */
export function appPathForLink(link: string): string {
  const url = asStorefrontUrl(link);

  if (url === null) {
    return link;
  }

  const path = melaAppPath(url.pathname, url.search, url.hash);
  const isWeb = !link.startsWith(`${SCHEME}://`);

  return path ?? (isWeb ? '/' : link);
}

/**
 * The app's screen for a link Mela's own API handed over, such as a family's receipt or a
 * household's invitation, whatever host the API was given (`WEB_URL` is the machine running
 * `pnpm dev` in development); null for a page Mela has no screen for, which stays on the web.
 */
export function screenForMelaLink(link: string): string | null {
  try {
    const url = new URL(link);

    return melaAppPath(url.pathname, url.search, url.hash);
  } catch {
    return null;
  }
}
