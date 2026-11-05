'use client';

import { useSyncExternalStore } from 'react';

const subscribeToNothing = () => () => undefined;

/**
 * Something only the browser knows, such as the platform or a saved setting. The server renders
 * `onServer`, and the browser swaps in `read()` straight after hydrating, without a mismatch.
 * `read` must return the same value each time it's called, or React renders forever.
 */
export function useBrowserValue<Value>(read: () => Value, onServer: Value): Value {
  return useSyncExternalStore(subscribeToNothing, read, () => onServer);
}

const isTrue = () => true;

/** False on the server and in the first render, then true. */
export function useIsBrowser(): boolean {
  return useBrowserValue(isTrue, false);
}
