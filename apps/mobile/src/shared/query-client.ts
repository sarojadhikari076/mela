import { CACHE_MAX_AGE } from '@mela/native/cache';
import { QueryClient } from '@tanstack/react-query';

/**
 * Mela's one query cache, its answers kept as long as they're kept on the phone (decision 994),
 * so a ticket opens at a gate with no signal. In a module of its own so Fast Refresh keeps it.
 */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { gcTime: CACHE_MAX_AGE } },
});
