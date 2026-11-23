import { attempt } from '@mela/api-client';
import { useQueryClient } from '@tanstack/react-query';

import { useProblem } from './problem';
import { ME_QUERY } from './session';

type Request = Parameters<typeof attempt<unknown>>[0];

/**
 * Sends one change to the account, as `useVenueCall` sends one to a venue: null once it's done and
 * the account has been read again, so whatever shows it (the account sheet, Settings) already has
 * the change as the sheet closes; else what went wrong, in the account's language.
 */
export function useAccountCall(): (request: Request) => Promise<string | null> {
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  return async (request) => {
    const result = await attempt(request);

    if (!result.ok) {
      return sayProblem(result);
    }

    await queryClient.invalidateQueries({ queryKey: ME_QUERY });

    return null;
  };
}
