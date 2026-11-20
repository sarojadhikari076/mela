import { CACHE_MAX_AGE } from '@mela/native/cache';
import { QueryClient } from '@tanstack/react-query';

/**
 * The app's one query cache. Answers stay as long as they're kept on the phone (decision 994). In
 * a module of its own so that Fast Refresh, re-running the root layout, keeps it: a mounted
 * `useQuery` holds on to the cache it started with, and would go on watching a discarded one.
 */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { gcTime: CACHE_MAX_AGE } },
});
