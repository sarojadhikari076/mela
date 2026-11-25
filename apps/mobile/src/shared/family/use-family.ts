import type { FamilyBookingSummary } from '@mela/contracts';
import { useQuery } from '@tanstack/react-query';

import { useCurrentSession } from '../session';

import { familyListQuery } from './family-api';

export type FamilyReach = {
  /** Every palace function the account's mobiles are on, the soonest first. */
  functions: FamilyBookingSummary[];
  /** Still reading them, with nothing kept to show. */
  isReading: boolean;
  /** They couldn't be read: no signal, and nothing kept from before. */
  isUnreachable: boolean;
  refetch: () => Promise<unknown>;
};

/** What the account reaches at palaces, on its session (decisions 1124, 1127). */
export function useFamilyReach(): FamilyReach {
  const { isSignedIn } = useCurrentSession();
  const list = useQuery({ ...familyListQuery, enabled: isSignedIn });

  return {
    functions: list.data ?? [],
    isReading: list.isPending && list.fetchStatus !== 'idle',
    isUnreachable: list.isError && list.data === undefined,
    refetch: list.refetch,
  };
}

/** How a function's own page stands for the account, from the list it is found in. */
export type FunctionAccess = 'signedOut' | 'reading' | 'gate' | 'unreachable' | 'found';

type Listed = { functions: readonly { id: string }[]; isReading: boolean; isUnreachable: boolean };

/**
 * Whether the account opens a function (decision 1127): signed out, it asks to sign in; while
 * the session or the list is read, a placeholder; a function none of the account's mobiles is on
 * asks for the mobile the venue or the family has; with no signal and nothing kept, it says so.
 * A link from Viber lands here as readily as a tap in the list.
 */
export function useAccessIn(listed: Listed, id: string): FunctionAccess {
  const { isRestoring, isSignedIn } = useCurrentSession();

  if (isRestoring) {
    return 'reading';
  }

  if (!isSignedIn) {
    return 'signedOut';
  }

  if (listed.functions.some((each) => each.id === id)) {
    return 'found';
  }

  if (listed.isReading) {
    return 'reading';
  }

  return listed.isUnreachable ? 'unreachable' : 'gate';
}

/** A palace function's page, found in what the account reaches. */
export function useFunctionAccess(bookingId: string): FunctionAccess {
  return useAccessIn(useFamilyReach(), bookingId);
}
