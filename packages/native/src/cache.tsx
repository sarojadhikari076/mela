import type { NativeApp } from '@mela/contracts';
import {
  defaultShouldDehydrateQuery,
  IsRestoringProvider,
  QueryClientProvider,
  type DehydratedState,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import {
  persistQueryClientRestore,
  persistQueryClientSave,
  persistQueryClientSubscribe,
  type PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client';
import { useEffect, useState, type ReactNode } from 'react';

import { KEEPS_NOTHING, keeperFor } from './keeper';
import { keptValues, openAccountDatabase } from './vault';

/** How long a kept answer can be shown offline before it's thrown away rather than shown. */
export const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

type AccountQueryProviderProps = {
  app: NativeApp;
  client: QueryClient;
  /** The account in use, whose answers are kept in its own database; null when signed out. */
  userId: string | null;
  /** Whether an answer may be kept. Answers about the phone, such as session tokens, are not. */
  keeps: (queryKey: QueryKey) => boolean;
  /** Whose answers a cache holds, or null if it can't tell, as just after a switch. */
  ownerOf: (state: DehydratedState) => string | null;
  /** Changes with each release, so an update never reads answers shaped by the one before. */
  version: string;
  children: ReactNode;
};

/** Nobody's answers have been read back yet, as the app opens. */
const NOT_YET = Symbol('not yet');

/**
 * TanStack Query, its answers kept in the account's encrypted database (doc 23, decision 994), so
 * the app opens with what it last knew, offline included. When the account in use changes, its
 * own answers are read back and kept from then on, and the last one's are kept no more; queries
 * wait while they're read. The screens stay mounted throughout.
 *
 * TanStack's `PersistQueryClientProvider` restores once and keeps the persister it started with,
 * which would go on keeping the first account's answers after a switch, so the restore and the
 * keeping are run here, again for each account. `keeps`, `ownerOf` and the client must be stable.
 */
export function AccountQueryProvider({
  app,
  client,
  userId,
  keeps,
  ownerOf,
  version,
  children,
}: AccountQueryProviderProps) {
  const [restoredFor, setRestoredFor] = useState<string | null | typeof NOT_YET>(NOT_YET);

  useEffect(() => {
    const options: PersistQueryClientOptions = {
      queryClient: client,
      persister:
        userId === null
          ? KEEPS_NOTHING
          : keeperFor(keptValues(openAccountDatabase(app, userId)), userId, ownerOf),
      maxAge: CACHE_MAX_AGE,
      buster: version,
      dehydrateOptions: {
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) && keeps(query.queryKey),
      },
    };
    let isCurrent = true;
    let stopKeeping: (() => void) | undefined;

    void persistQueryClientRestore(options)
      // Answers that can't be read back are thrown away by the restore, and asked for again.
      .catch(() => undefined)
      .finally(() => {
        if (isCurrent) {
          stopKeeping = persistQueryClientSubscribe(options);
          // What the cache already holds, as answers asked for during a switch can land before
          // the session names the account; the keeper writes them only if they're its own.
          void persistQueryClientSave(options).catch(() => undefined);
          setRestoredFor(userId);
        }
      });

    return () => {
      isCurrent = false;
      stopKeeping?.();
    };
  }, [app, client, userId, keeps, ownerOf, version]);

  return (
    <QueryClientProvider client={client}>
      <IsRestoringProvider value={restoredFor !== userId}>{children}</IsRestoringProvider>
    </QueryClientProvider>
  );
}
