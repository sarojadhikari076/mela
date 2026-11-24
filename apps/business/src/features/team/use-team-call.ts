import { attempt } from '@mela/api-client';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';

import { useProblem } from '../../shared/problem';

import { teamKey } from './team-query';

type ApiCall = Parameters<typeof attempt>[0];

/**
 * A change to the team (decision 1018): made on the API, the team read again once it lands, and a
 * toast either way. Null once made, else why not, for a form to show where it was asked.
 */
export function useTeamCall(organizationId: string) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sayProblem = useProblem();

  return async (call: ApiCall, done: string, { isQuiet = false } = {}) => {
    const result = await attempt(call);

    if (!result.ok) {
      const problem = sayProblem(result);

      if (!isQuiet) {
        toast.show({ variant: 'danger', label: problem });
      }

      return problem;
    }

    await queryClient.invalidateQueries({ queryKey: teamKey(organizationId) });
    toast.show({ variant: 'success', label: done });

    return null;
  };
}
