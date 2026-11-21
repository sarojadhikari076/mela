import { businessAppPath } from '@mela/contracts';

/**
 * What follows a link's `#`, where Mela puts a token so it never reaches a server or a log
 * (decision 253). Expo Router keeps a native link's path and query but drops its fragment, so a
 * screen reads it from the link itself (decision 992). Null when there's none.
 */
export function linkFragment(url: string | null | undefined): string | null {
  const at = url?.indexOf('#') ?? -1;
  const fragment = at === -1 || !url ? '' : url.slice(at + 1);

  return fragment === '' ? null : fragment;
}

const SCHEME = 'melabusiness';
const DASHBOARD = 'https://app.melatickets.com';

/** A link as the dashboard's address, whether it came that way or by the app's own scheme. */
function asDashboardUrl(link: string): URL | null {
  const fromScheme = link.startsWith(`${SCHEME}://`);
  const address = fromScheme
    ? `${DASHBOARD}/${link.slice(SCHEME.length + 3).replace(/^\/+/, '')}`
    : link.startsWith('/')
      ? `${DASHBOARD}${link}`
      : link;

  try {
    const url = new URL(address);

    return url.origin === DASHBOARD ? url : null;
  } catch {
    return null;
  }
}

/**
 * Where a link into the app opens (decision 1002): a dashboard venue page at the app's own screen
 * for it, and a team email's switch into one through `/switch`, which makes its organisation the
 * one in use first. Anything else, the password reset and invitation links among them, opens as
 * it came, its fragment kept for the screen to read.
 */
export function appPathForLink(link: string): string {
  const url = asDashboardUrl(link);

  if (!url) {
    return link;
  }

  if (url.pathname === '/switch') {
    const to = businessAppPath(new URL(url.searchParams.get('to') ?? '/', DASHBOARD).pathname);
    const organizationId = url.searchParams.get('org');

    return to && organizationId
      ? `/switch?${new URLSearchParams({ org: organizationId, to }).toString()}`
      : link;
  }

  return businessAppPath(url.pathname) ?? link;
}
