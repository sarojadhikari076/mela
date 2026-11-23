import type { CurrentUser } from '@mela/contracts';
import type { AppRootSetup } from '@mela/native/app-root';
import {
  appClients,
  ME_QUERY,
  meReader,
  ownerOfAnswers,
  signOutOfEverything,
  useSessionRead,
} from '@mela/native/session';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { API_URL, APP_VERSION } from '../lib/config';

import { letGoOfFamilyProofs } from './family/kept-proofs';
import { letGoOfKeptInvitations } from './kept-invitations';
import { letGoOfKeptOrders, THIS_PHONE } from './kept-orders';
import { queryClient } from './query-client';

export { ME_QUERY } from '@mela/native/session';

/** This app, as it names itself to the API and in what it keeps on the phone. */
export const APP = 'mobile';

/**
 * A refusal anywhere asks who is signed in again (decision 1063), so the signed-out screen takes
 * over from whichever screen met it.
 */
const clients = appClients(APP, API_URL, () => {
  void queryClient.invalidateQueries({ queryKey: ME_QUERY });
});

/** How Mela names itself to the API, on every request (decision 975). */
export const IDENTITY = clients.identity;

/** Better Auth, its session kept in the secure store (decision 985). */
export const auth = clients.auth;

/** The API, with the session and the app's name on every call (decision 975). */
export const api = clients.api;

/**
 * Every answer Mela keeps is the signed-in person's own, kept in their encrypted database: their
 * orders, with the tokens that open them, so a ticket shows at a gate with no signal (doc 23).
 */
const keepsAnswer = (): boolean => true;

const readMe = meReader(api);

/** What the root layout keeps each account's answers with (decision 994). */
/**
 * How long Mela's kept answers last with the app unopened (decision 1063): long enough for tickets
 * bought months ahead to open at the gate with no signal, which a week's limit threw away.
 */
export const KEPT_FOR_MS = 180 * 86_400_000;

export const ROOT: AppRootSetup = {
  app: APP,
  keptFor: KEPT_FOR_MS,
  auth,
  client: queryClient,
  keeps: keepsAnswer,
  ownerOf: ownerOfAnswers,
  version: APP_VERSION,
  // Found tickets and their QR codes stay on the phone with nobody signed in (decision 1041).
  signedOutOwner: THIS_PHONE,
};

export type CurrentSession = {
  /** Better Auth hasn't yet read the session from the secure store, as the app opens. */
  isRestoring: boolean;
  isSignedIn: boolean;
  /** Who is signed in, once the API has answered, or as last kept on the phone. */
  user: CurrentUser | null;
  /** The API refused the session, so the phone lets it go (decision 994). */
  isRefused: boolean;
};

/** The session this phone holds and, once the API answers, who it belongs to. */
export function useCurrentSession(): CurrentSession {
  const { session, hasRead, me, isRefused } = useSessionRead(auth, readMe);

  return {
    isRestoring: !hasRead,
    isSignedIn: Boolean(session),
    user: session ? (me.data ?? null) : null,
    isRefused,
  };
}

/** Signs out, forgetting the session, the cache and the person's database (decision 994). */
export function useSignOut(): () => void {
  const queryClient = useQueryClient();

  return () => {
    // Signing out of every account deletes the phone's own database with theirs (decision 1041),
    // so what Mela showed from it goes too: found tickets, family proofs and invitations.
    letGoOfKeptOrders();
    letGoOfFamilyProofs();
    letGoOfKeptInvitations();
    signOutOfEverything(APP, auth, queryClient).catch(() => undefined);
  };
}

/** A session the API refuses, signed out elsewhere or deleted, is let go on this phone too. */
export function useLetGoOfRefusedSession(): void {
  const { isRefused } = useCurrentSession();
  const signOut = useSignOut();

  useEffect(() => {
    if (isRefused) {
      signOut();
    }
  }, [isRefused, signOut]);
}
