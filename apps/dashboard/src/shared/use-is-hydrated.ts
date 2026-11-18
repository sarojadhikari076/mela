'use client';

import { useSyncExternalStore } from 'react';

const noSubscription = () => () => undefined;

/** False on the server and in the first render that hydrates it, true from then on. */
export function useIsHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}
