import { meControllerMe, meControllerUpdate } from '@mela/api-client';
import { currentUserSchema, type CurrentUser, type Language } from '@mela/contracts';
import { createNativeApi } from '@mela/native/api';
import { createNativeAuth } from '@mela/native/auth';
import { clientIdentity } from '@mela/native/identity';
import { deleteEveryAccountDatabase } from '@mela/native/vault';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type DehydratedState,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { useToast } from 'heroui-native';
import { useState } from 'react';
import { useTranslations } from 'use-intl';

import { API_URL } from '../lib/config';

/** This app, as it names itself to the API and in what it keeps on the phone. */
export const APP = 'business';

/** How this app names itself to the API, on every request (decision 975). */
export const IDENTITY = clientIdentity(APP);

/** Better Auth, its session kept in the secure store (decision 985). */
export const auth = createNativeAuth({ baseURL: API_URL, client: IDENTITY });

/** The API, with the session and the app's name on every call (decision 975). */
export const api = createNativeApi({
  baseUrl: API_URL,
  client: IDENTITY,
  cookie: () => auth.getCookie(),
});

export const ME_QUERY = ['me'] as const;

/**
 * Queries about the phone rather than the account in use, such as which accounts are signed in on
 * it, which a change of account leaves alone. Every other query is the account's.
 */
export const PHONE_SCOPE = 'phone';

/** Whether an answer is kept in the account's database: the phone's own, holding tokens, aren't. */
export function keepsAnswer(queryKey: QueryKey): boolean {
  return queryKey[0] !== PHONE_SCOPE;
}

/** Whose answers a cache holds, by who `GET /v1/me` said was signed in; null with none. */
export function ownerOfAnswers({ queries }: DehydratedState): string | null {
  const me = queries.find(({ queryKey }) => queryKey[0] === ME_QUERY[0])?.state.data;

  return currentUserSchema.safeParse(me).data?.id ?? null;
}

/** The API no longer takes the session the phone holds: signed out elsewhere, or deleted (994). */
class RefusedSession extends Error {
  constructor() {
    super('The API refused this session');
    this.name = 'RefusedSession';
  }
}

async function readMe(): Promise<CurrentUser> {
  const { data, response } = await meControllerMe({ client: api });

  if (response?.status === 401) {
    throw new RefusedSession();
  }

  if (!response?.ok) {
    throw new Error(`GET /v1/me answered ${String(response?.status ?? 'nothing')}`);
  }

  return currentUserSchema.parse(data);
}

/** The account a session belongs to, as Better Auth hands it back. Its token is never shown. */
export type SignedInAccount = { sessionToken: string; userId: string; name: string; email: string };

export type CurrentSession = {
  /**
   * Better Auth hasn't yet read the session from the secure store, as the app opens. Only then:
   * it marks every later refetch pending while no one is signed in, as when someone signs in,
   * and waiting on those would unmount every screen (decision 990). A session it kept is enough to
   * open on: the API's check goes on behind the first screen, rather than holding the splash for
   * a round trip, or a timeout with no signal, and a refusal signs out as it would later (1015).
   */
  isRestoring: boolean;
  isSignedIn: boolean;
  /** The account in use, from the session itself, before the API has been asked anything. */
  account: SignedInAccount | null;
  /** Who is signed in, with their organisations, once the API has answered. */
  user: CurrentUser | null;
  /** The API refused the session in use, so the phone has to let it go (994). */
  isRefused: boolean;
  /** When that answer arrived, from the API or as kept on the phone; null before there is one. */
  updatedAt: number | null;
};

/** The session this phone holds and, once the API answers, who it belongs to. */
export function useCurrentSession(): CurrentSession {
  const { data: session, isPending } = auth.useSession();
  const [hasRead, setHasRead] = useState(false);

  if ((!isPending || session) && !hasRead) {
    setHasRead(true);
  }

  const me = useQuery({
    queryKey: ME_QUERY,
    queryFn: readMe,
    enabled: Boolean(session),
    // A refusal won't change by asking again; anything else might be the signal.
    retry: (count, error) => !(error instanceof RefusedSession) && count < 3,
  });
  const account = session && {
    sessionToken: session.session.token,
    userId: session.user.id,
    name: session.user.name,
    email: session.user.email,
  };

  return {
    isRestoring: !hasRead,
    isSignedIn: Boolean(session),
    account: account ?? null,
    user: me.data ?? null,
    isRefused: me.error instanceof RefusedSession,
    updatedAt: me.dataUpdatedAt === 0 ? null : me.dataUpdatedAt,
  };
}

/**
 * Reads the session again, as after a new password ended every session of its account on the
 * API (decision 992): if it was the one in use, the app signs out, as it would on its next call.
 */
export function refreshSession(): void {
  auth.$store.notify('$sessionSignal');
}

/**
 * After the account in use changes, as the dashboard loads its home page afresh (decision 991):
 * every answer cached so far was the other account's, so each is emptied, and the ones on screen
 * are asked again as the new account. Done when they have answered.
 */
export async function startAfresh(queryClient: QueryClient): Promise<void> {
  await queryClient.resetQueries({ predicate: ({ queryKey }) => queryKey[0] !== PHONE_SCOPE });
}

/**
 * Signing out of every account on this phone (decisions 989, 991 and 994). The Expo client forgets
 * the sessions before it asks the API, so this works with no signal; the cache is emptied, and every
 * account's database and key deleted, either way, so the next person finds none of it.
 */
export async function signOutOfEverything(queryClient: QueryClient): Promise<void> {
  try {
    await auth.signOut();
  } finally {
    queryClient.clear();
    deleteEveryAccountDatabase(APP);
  }
}

export function useSignOut(): () => void {
  const queryClient = useQueryClient();

  return () => {
    signOutOfEverything(queryClient).catch(() => undefined);
  };
}

/**
 * The account's language, as the dashboard's switch sets it (decision 442). The app reads in the
 * new one at once, and goes back with a message if the API doesn't take it.
 */
export function useChooseLanguage(): (language: Language) => void {
  const t = useTranslations('settings');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: async (language: Language) => {
      await meControllerUpdate({ client: api, body: { language }, throwOnError: true });
    },
    onMutate: async (language) => {
      await queryClient.cancelQueries({ queryKey: ME_QUERY });
      const before = queryClient.getQueryData<CurrentUser>(ME_QUERY);

      if (before) {
        queryClient.setQueryData<CurrentUser>(ME_QUERY, { ...before, language });
      }

      return { before };
    },
    onError: (_error, _language, saved) => {
      if (saved?.before) {
        queryClient.setQueryData(ME_QUERY, saved.before);
      }

      toast.show({ variant: 'danger', label: t('languageFailed') });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ME_QUERY }),
  });

  return mutate;
}
