/**
 * Registers the storefront's offline worker (`public/family-sw.js`) for one page, so it opens with
 * no signal: the family's gift table (decision 952) and a buyer's tickets (decision 1063).
 * Production only, as the door's is: a development server changes its files constantly, and a
 * worker caching them would serve stale code. Its scope is the pages it was asked for in this
 * language alone, and the page it caches first is the one that asked.
 */
export function registerOfflinePage(pathname: string, scope: string): void {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) {
    return;
  }

  const params = new URLSearchParams({
    build: process.env.NEXT_PUBLIC_BUILD_NAME ?? '',
    page: pathname,
  });

  void navigator.serviceWorker
    .register(`/family-sw.js?${params.toString()}`, { scope })
    .catch(() => undefined);
}

/** The family's pages in this language. */
export function registerFamilyWorker(pathname: string): void {
  const [, language = 'ne'] = pathname.split('/');

  registerOfflinePage(pathname, `/${language}/f/`);
}

/** A buyer's orders in this language: `/orders/` for English, `/ne/orders/` for Nepali. */
export function registerTicketsWorker(pathname: string): void {
  const at = pathname.indexOf('/orders/');

  if (at >= 0) {
    registerOfflinePage(pathname, pathname.slice(0, at + '/orders/'.length));
  }
}
