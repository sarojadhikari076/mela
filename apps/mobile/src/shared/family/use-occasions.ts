import { useQueries } from '@tanstack/react-query';

import { occasionListQuery } from './occasions-api';
import { reachedOccasions, type ReachedOccasion } from './reached-occasions';
import { useFamilyProofs } from './use-family';

/** Every function the phone's numbers plan on Mela, and whether they are still being read. */
export function useHomeFunctions(): { functions: ReachedOccasion[]; isReading: boolean } {
  const { proofs, isReading } = useFamilyProofs();
  const lists = useQueries({ queries: proofs.map((proof) => occasionListQuery(proof)) });

  return {
    functions: reachedOccasions(
      proofs,
      lists.map(({ data }) => data),
    ),
    isReading: isReading || lists.some((list) => list.isPending && list.fetchStatus !== 'idle'),
  };
}
