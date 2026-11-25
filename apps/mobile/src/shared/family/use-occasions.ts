import type { OccasionSummary } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';

import { useCurrentSession } from '../session';

import { occasionListQuery } from './occasions-api';
import { plannedOccasions } from './reached-occasions';

export type HomeFunctions = {
  functions: OccasionSummary[];
  /** Still reading the list, with nothing kept to show. */
  isReading: boolean;
  /** The list couldn't be read: no signal, and nothing kept from before. */
  isUnreachable: boolean;
  refetch: () => Promise<unknown>;
};

/** Every function the account plans on Mela, read on its session (decision 1127). */
export function useHomeFunctions(): HomeFunctions {
  const { isSignedIn } = useCurrentSession();
  const list = useQuery({ ...occasionListQuery, enabled: isSignedIn });

  return {
    functions: plannedOccasions(list.data ?? []),
    isReading: list.isPending && list.fetchStatus !== 'idle',
    isUnreachable: list.isError && list.data === undefined,
    refetch: list.refetch,
  };
}
