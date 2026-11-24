import { attempt, platformDiscoveryControllerSetFeatured } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';

import { useProblem } from '../../shared/problem';
import { api } from '../../shared/session';

import { CONSOLE_KEY } from './console-queries';

/**
 * The home page's Featured shelf saved in a new order (decision 1032): moved, added to or taken
 * from, each change saved as it's made, as the shelf has no reason to give.
 */
export function useSaveFeatured() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  return async (eventIds: string[], done: string) => {
    const result = await attempt(() =>
      platformDiscoveryControllerSetFeatured({ client: api, body: { eventIds } }),
    );

    if (!result.ok) {
      toast.show({ variant: 'danger', label: sayProblem(result) });
      return false;
    }

    await queryClient.invalidateQueries({ queryKey: CONSOLE_KEY });
    toast.show({ variant: 'success', label: done });

    return true;
  };
}
