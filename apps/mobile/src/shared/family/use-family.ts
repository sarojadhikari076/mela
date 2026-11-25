import { useQueries, useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useNow } from 'use-intl';

import { useCurrentSession } from '../session';

import { accountFamilySessionsQuery, failureOf, familyListQuery } from './family-api';
import { forgetFamilyProof, useKeptFamilyProofs, type FamilyProof } from './kept-proofs';
import { liveProofs, reachedFunctions, type ReachedFunction } from './reach';

const MINUTE_MS = 60_000;

/** Every number this phone may open family pages with, as `liveProofs` orders them. */
export function useFamilyProofs(): { proofs: FamilyProof[]; isReading: boolean } {
  const { isSignedIn } = useCurrentSession();
  const sessions = useQuery({ ...accountFamilySessionsQuery, enabled: isSignedIn });
  const kept = useKeptFamilyProofs();
  // A proof that ended while the app was open drops out as use-intl's clock moves on.
  const now = useNow({ updateInterval: MINUTE_MS }).getTime();

  return {
    proofs: liveProofs(isSignedIn ? (sessions.data ?? []) : [], kept, now),
    isReading: isSignedIn && sessions.isPending,
  };
}

export type FamilyReach = {
  proofs: FamilyProof[];
  /** Each function once, by the first number that reaches it, the soonest first. */
  functions: ReachedFunction[];
  /** Still reading which numbers there are, or what they reach, with nothing kept to show. */
  isReading: boolean;
  /** Some number's functions couldn't be read: no signal, and nothing kept from before. */
  isUnreachable: boolean;
  refetch: () => Promise<unknown>;
};

/**
 * What every number on this phone reaches, read and kept by number. A number the API refuses is
 * one whose proof has run out: a proof kept on the phone goes, and the gate asks for it again.
 */
export function useFamilyReach(): FamilyReach {
  const { proofs, isReading } = useFamilyProofs();
  const lists = useQueries({ queries: proofs.map((proof) => familyListQuery(proof)) });
  // Joined, so the effect below runs when the refused numbers change, not on every render.
  const refused = lists
    .flatMap((list, index) =>
      failureOf(list.error) === 'gate' && list.data === undefined
        ? [proofs[index]?.phone ?? '']
        : [],
    )
    .join(' ');
  const functions = reachedFunctions(
    proofs,
    lists.map(({ data }) => data),
  );

  useEffect(() => {
    for (const phone of refused.split(' ').filter(Boolean)) {
      forgetFamilyProof(phone);
    }
  }, [refused]);

  return {
    proofs,
    functions,
    isReading: isReading || lists.some((list) => list.isPending && list.fetchStatus !== 'idle'),
    isUnreachable: lists.some((list) => list.isError && list.data === undefined),
    refetch: () => Promise.all(lists.map((list) => list.refetch())),
  };
}

/** How a function's own page stands: still finding which number opens it, none does, or found. */
export type FunctionAccess =
  | { state: 'reading' }
  | { state: 'gate' }
  | { state: 'unreachable' }
  | { state: 'found'; proof: FamilyProof };

/**
 * Which of this phone's numbers opens a function (decision 923): the first whose list holds it. A
 * function no number reaches asks for one, as a link from Viber opens for someone new; with no
 * signal and nothing kept, it says so rather than ask for a code it couldn't send.
 */
export function useFunctionAccess(bookingId: string): FunctionAccess {
  const reach = useFamilyReach();
  const found = reach.functions.find(({ id }) => id === bookingId);

  if (found) {
    return { state: 'found', proof: found.proof };
  }

  if (reach.isReading) {
    return { state: 'reading' };
  }

  return reach.isUnreachable ? { state: 'unreachable' } : { state: 'gate' };
}
