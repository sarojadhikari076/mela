'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

/**
 * Server components still do the first paint, so a cached read is only ever the second one and
 * after. `staleTime` keeps a drawer that is opened, closed and opened again from asking twice in
 * a few seconds, and the live stream is what makes a read stale before then, so refetching on
 * focus or reconnect would only repeat work the stream already asks for.
 */
const STALE_MS = 30_000;

function newQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_MS,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        // A refused request is refused: only an unreachable API is worth trying again.
        retry: (count, error) => count < 1 && (error as { status?: number }).status === undefined,
      },
    },
  });
}

export type QueryProviderProps = { children: ReactNode };

/** One client per browser tab. `useState` keeps it across renders without a module-level global. */
export function QueryProvider({ children }: QueryProviderProps) {
  const [client] = useState(newQueryClient);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
