import type { FamilyBookingSummary } from '@mela/contracts';

import type { FamilyProof } from './kept-proofs';

/**
 * Every number this phone may open family pages with (decision 923): the signed-in account's
 * proved mobiles first, each with a proof the account mints, then those proved by a family code
 * on this phone, each number once. A proof that has ended is left out, wherever it came from.
 */
export function liveProofs(
  fromAccount: readonly FamilyProof[],
  kept: readonly FamilyProof[],
  now: number,
): FamilyProof[] {
  const phones = new Set(fromAccount.map(({ phone }) => phone));

  return [...fromAccount, ...kept.filter(({ phone }) => !phones.has(phone))].filter(
    ({ expiresAt }) => Date.parse(expiresAt) > now,
  );
}

/** A function as the list shows it, with the number that opens it. */
export type ReachedFunction = FamilyBookingSummary & { proof: FamilyProof };

/**
 * What the numbers reach, each function once, opened by the first number whose list holds it:
 * a host who is also a delegate somewhere sees their own booking as its host.
 */
export function reachedFunctions(
  proofs: readonly FamilyProof[],
  lists: readonly (readonly FamilyBookingSummary[] | undefined)[],
): ReachedFunction[] {
  const seen = new Set<string>();

  return lists.flatMap((list, index) => {
    const proof = proofs[index];

    if (proof === undefined) {
      return [];
    }

    return (list ?? []).flatMap((booking) => {
      if (seen.has(booking.id)) {
        return [];
      }

      seen.add(booking.id);

      return [{ ...booking, proof }];
    });
  });
}
