import { meControllerMe, type ApiClient } from '@mela/api-client';
import { currentUserSchema, type CurrentUser, type NativeApp } from '@mela/contracts';
import { useQuery, type DehydratedState, type QueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { createNativeApi, type TwoStepNeed } from './api';
import { createNativeAuth, type NativeAuth } from './auth';
import { clientIdentity } from './identity';
import { deleteEveryAccountDatabase } from './vault';

/**
 * An app's clients (decisions 975 and 985): how it names itself on every request, Better Auth with
 * its session in the secure store, and the API carrying that session.
 */
export function appClients(
  app: NativeApp,
  baseUrl: string,
  onRefused?: () => void,
  onTwoStep?: (need: TwoStepNeed) => void,
) {
  const identity = clientIdentity(app);
  const auth = createNativeAuth({ baseURL: baseUrl, client: identity });
  const api = createNativeApi({
    baseUrl,
    client: identity,
    cookie: () => auth.getCookie(),
    onRefused,
    onTwoStep,
  });

  return { identity, auth, api };
}

/** Who is signed in, as `GET /v1/me` says: the key both apps read it under. */
export const ME_QUERY = ['me'] as const;

/** The API no longer takes the session the phone holds: signed out elsewhere, or deleted (994). */
export class RefusedSession extends Error {
  constructor() {
    super('The API refused this session');
    this.name = 'RefusedSession';
  }
}

/** Reads `GET /v1/me` for an app's API client, telling a refused session from anything else. */
export function meReader(api: ApiClient): () => Promise<CurrentUser> {
  return async () => {
    const { data, response } = await meControllerMe({ client: api });

    if (response?.status === 401) {
      throw new RefusedSession();
    }

    if (!response?.ok) {
      throw new Error(`GET /v1/me answered ${String(response?.status ?? 'nothing')}`);
    }

    return currentUserSchema.parse(data);
  };
}

/** Whose answers a cache holds, by who `GET /v1/me` said was signed in; null with none. */
export function ownerOfAnswers({ queries }: DehydratedState): string | null {
  const me = queries.find(({ queryKey }) => queryKey[0] === ME_QUERY[0])?.state.data;

  return currentUserSchema.safeParse(me).data?.id ?? null;
}

/**
 * Signing out of every account on this phone (decisions 989, 991 and 994). The Expo client forgets
 * the sessions before it asks the API, so this works with no signal; the cache is emptied, and every
 * account's database and key deleted, either way, so the next person finds none of it.
 */
export async function signOutOfEverything(
  app: NativeApp,
  auth: NativeAuth,
  queryClient: QueryClient,
): Promise<void> {
  try {
    await auth.signOut();
  } finally {
    queryClient.clear();
    deleteEveryAccountDatabase(app);
  }
}

/**
 * The session the phone holds, whether Better Auth has read it from the secure store yet, and
 * who it is, as `GET /v1/me` says. Only the first read counts as restoring: Better Auth marks every
 * later refetch pending while nobody is signed in, and waiting on those would unmount every screen
 * (decision 990). A refusal won't change by asking again; anything else might be the signal.
 */
export function useSessionRead(auth: NativeAuth, readMe: () => Promise<CurrentUser>) {
  const { data: session, isPending } = auth.useSession();
  const [hasRead, setHasRead] = useState(false);

  if ((!isPending || session) && !hasRead) {
    setHasRead(true);
  }

  const me = useQuery({
    queryKey: ME_QUERY,
    queryFn: readMe,
    enabled: Boolean(session),
    retry: (count, error) => !(error instanceof RefusedSession) && count < 3,
  });

  return { session, hasRead, me, isRefused: me.error instanceof RefusedSession };
}
