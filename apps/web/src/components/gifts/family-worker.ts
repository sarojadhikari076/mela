/**
 * Registers the family pages' service worker (`public/family-sw.js`), so the gift table opens with
 * no signal (decision 952). Production only, as the door's is: a development server changes its
 * files constantly, and a worker caching them would serve stale code. Its scope is the family's
 * pages in this language alone, and the page it caches first is the one that asked.
 */
export function registerFamilyWorker(pathname: string): void {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) {
    return;
  }

  const [, language = 'ne'] = pathname.split('/');
  const params = new URLSearchParams({
    build: process.env.NEXT_PUBLIC_BUILD_NAME ?? '',
    page: pathname,
  });

  void navigator.serviceWorker
    .register(`/family-sw.js?${params.toString()}`, { scope: `/${language}/f/` })
    .catch(() => undefined);
}
