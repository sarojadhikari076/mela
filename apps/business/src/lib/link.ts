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
