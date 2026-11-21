import { useState } from 'react';

/**
 * A list pulled down to read again: the spinner for the pull alone, not for a refetch as the app
 * comes back or a sale lands.
 */
export function usePull(refetch: () => Promise<unknown>) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  return {
    isRefreshing,
    onRefresh: () => {
      setIsRefreshing(true);
      void refetch().finally(() => {
        setIsRefreshing(false);
      });
    },
  };
}
