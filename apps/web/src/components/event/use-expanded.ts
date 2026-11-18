'use client';

import { useSyncExternalStore } from 'react';

/** The event page's two-column width: the article fills the window, so its container's 840px. */
const EXPANDED = '(min-width: 840px)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(EXPANDED);

  query.addEventListener('change', onChange);

  return () => {
    query.removeEventListener('change', onChange);
  };
}

/**
 * Whether the page has two columns, once the browser can say; null on the server and in the first
 * render, where CSS alone picks the basket. After that only one basket is in the page, so text in
 * it is never found twice.
 */
export function useIsExpanded(): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(EXPANDED).matches,
    () => null,
  );
}
