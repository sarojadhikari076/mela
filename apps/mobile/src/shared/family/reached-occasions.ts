import type { OccasionSummary } from '@mela/contracts';

import type { FamilyProof } from './kept-proofs';

/** A function planned on Mela, with the number that opens it. */
export type ReachedOccasion = OccasionSummary & { proof: FamilyProof };

/**
 * The functions the phone's numbers belong to that no palace booking stands behind (decision
 * 1112): a palace's own already opens on the family's page, which it is the same function as.
 * Each once, by the first number that reaches it.
 */
export function reachedOccasions(
  proofs: readonly FamilyProof[],
  lists: readonly (readonly OccasionSummary[] | undefined)[],
): ReachedOccasion[] {
  const seen = new Set<string>();

  return lists.flatMap((list, index) => {
    const proof = proofs[index];

    if (proof === undefined) {
      return [];
    }

    return (list ?? []).flatMap((occasion) => {
      if (occasion.venueBooked || seen.has(occasion.id)) {
        return [];
      }

      seen.add(occasion.id);

      return [{ ...occasion, proof }];
    });
  });
}
