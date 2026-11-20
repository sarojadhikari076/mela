import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { DehydratedState } from '@tanstack/react-query';
import type { Persister } from '@tanstack/react-query-persist-client';

import type { KeptValues } from './vault';

/** Signed out, nothing is kept or restored. */
export const KEEPS_NOTHING: Persister = {
  persistClient: () => Promise.resolve(),
  restoreClient: () => Promise.resolve(undefined),
  removeClient: () => Promise.resolve(),
};

/**
 * Keeps a cache in an account's values only while the answers are that account's (decision 994).
 * A switch fills the cache with the next account's a moment before the session says so, and they
 * mustn't be written where the last one's are kept. `ownerOf` says whose answers a cache holds, or
 * null if it can't tell.
 */
export function keeperFor(
  storage: KeptValues,
  userId: string,
  ownerOf: (state: DehydratedState) => string | null,
  throttleTime = 1000,
): Persister {
  const kept = createAsyncStoragePersister({ storage, key: 'answers', throttleTime });

  return {
    ...kept,
    persistClient: (client) =>
      ownerOf(client.clientState) === userId ? kept.persistClient(client) : Promise.resolve(),
  };
}
