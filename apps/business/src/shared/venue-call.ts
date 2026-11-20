import { attempt } from '@mela/api-client';
import { useQueryClient } from '@tanstack/react-query';

import { useProblem } from './problem';

/** Every answer about a venue's bookings, which any change to one makes stale. */
export const venueKey = (organizationId: string) => ['venue', organizationId] as const;

type Request = Parameters<typeof attempt<unknown>>[0];

/**
 * Sends one change to the venue, as the dashboard's `useVenueCall` does: null once it's done and
 * the venue's answers have been read again, so the screen under a sheet already shows the change
 * as it closes; else what went wrong, in the account's language.
 */
export function useVenueCall(organizationId: string): (request: Request) => Promise<string | null> {
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  return async (request) => {
    const result = await attempt(request);

    if (!result.ok) {
      return sayProblem(result);
    }

    await queryClient.invalidateQueries({ queryKey: venueKey(organizationId) });

    return null;
  };
}
