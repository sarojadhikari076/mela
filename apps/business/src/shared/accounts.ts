import { attempt, meControllerRemove } from '@mela/api-client';
import { accountDeletionBlockersSchema } from '@mela/contracts';
import { useToast } from '@mela/native/toast';
import { accountsWithDatabases, deleteAccountDatabase } from '@mela/native/vault';
import { queryOptions, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useTranslations } from 'use-intl';

import {
  api,
  APP,
  auth,
  PHONE_SCOPE,
  signOutOfEverything,
  startAfresh,
  useCurrentSession,
  type SignedInAccount,
} from './session';

/*
 * Several accounts signed in on one phone, as on one browser (decisions 615 and 991). Better Auth
 * keeps a signed copy of each account's session beside the session cookie; the Expo plugin keeps
 * them in the secure store with it, and the API lists, switches between and ends them.
 */

type Answer = { error: { message?: string; statusText: string } | null };

/** Better Auth's client answers with an error rather than throwing; TanStack wants a throw. */
function orThrow({ error }: Answer): void {
  if (error) {
    throw new Error(error.message ?? error.statusText);
  }
}

/**
 * Every account signed in on this phone, the one in use among them, sorted by name. The phone's,
 * not an account's, so a change of account keeps it. It holds session tokens, which stay in
 * memory: the cache persisted to the phone (M1's encrypted cache) must leave it out.
 */
export const deviceAccountsQuery = queryOptions({
  queryKey: [PHONE_SCOPE, 'accounts'] as const,
  queryFn: async (): Promise<SignedInAccount[]> => {
    const answer = await auth.multiSession.listDeviceSessions();

    orThrow(answer);

    const accounts = (answer.data ?? [])
      .map(({ session, user }) => ({
        sessionToken: session.token,
        userId: user.id,
        name: user.name,
        email: user.email,
      }))
      .sort((one, other) => one.name.localeCompare(other.name));

    forgetAccountsNoLongerHere(accounts);

    return accounts;
  },
});

/**
 * An account signed out elsewhere, from the dashboard's devices for one, drops off
 * the API's list; its database goes the next time the phone reads the list (decision 994).
 */
function forgetAccountsNoLongerHere(accounts: SignedInAccount[]): void {
  const here = new Set(accounts.map(({ userId }) => userId));

  for (const userId of accountsWithDatabases(APP)) {
    if (!here.has(userId)) {
      deleteAccountDatabase(APP, userId);
    }
  }
}

/**
 * Makes another account on this phone the one in use. Done once the screens showing the last
 * account's answers have the new one's, so whoever switches never sees the two mixed.
 */
export function useSwitchAccount() {
  const t = useTranslations('account');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (sessionToken: string) => {
      orThrow(await auth.multiSession.setActive({ sessionToken }));
      await startAfresh(queryClient);
    },
    onError: () => {
      toast.show({ variant: 'danger', label: t('switchFailed') });
      // The API drops an account it can no longer open, so the list loses it.
      void queryClient.invalidateQueries({ queryKey: deviceAccountsQuery.queryKey });
    },
  });
}

/**
 * Signs the account in use out and leaves the others signed in: the API makes the next one the
 * one in use, as on the dashboard, and the screens start afresh as it.
 */
export function useSignOutOfAccount() {
  const t = useTranslations('account');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { account } = useCurrentSession();

  return useMutation({
    mutationFn: async () => {
      if (account) {
        orThrow(await auth.multiSession.revoke({ sessionToken: account.sessionToken }));
        deleteAccountDatabase(APP, account.userId);
        await startAfresh(queryClient);
        await queryClient.invalidateQueries({ queryKey: deviceAccountsQuery.queryKey });
      }
    },
    onError: () => {
      toast.show({ variant: 'danger', label: t('signOutFailed') });
    },
  });
}

/**
 * Makes the first account on the phone other than `except` the one in use, and starts the screens
 * afresh as it. False when the phone holds no other that the API will open.
 */
async function takeUpAnother(queryClient: QueryClient, except: string | null): Promise<boolean> {
  const listed = await auth.multiSession.listDeviceSessions();
  const next = listed.data?.find(({ user }) => user.id !== except);

  if (!next) {
    return false;
  }

  orThrow(await auth.multiSession.setActive({ sessionToken: next.session.token }));
  await startAfresh(queryClient);
  await queryClient.invalidateQueries({ queryKey: deviceAccountsQuery.queryKey });

  return true;
}

/**
 * Lets go of an account the API no longer takes, refused or deleted (decision 994): its database
 * and key go, and the next account on the phone takes over, or nobody when there's none.
 */
function useLeaveAccount(): (userId: string) => Promise<void> {
  const queryClient = useQueryClient();

  return async (userId) => {
    deleteAccountDatabase(APP, userId);

    const isTakenUp = await takeUpAnother(queryClient, userId).catch(() => false);

    if (!isTakenUp) {
      // Nobody to go to that the API will open: everything goes.
      await signOutOfEverything(queryClient).catch(() => undefined);
    }
  };
}

/**
 * When the API no longer takes the session in use, the phone lets the account go as if it had
 * signed out here (doc 23, decision 994): a sign-out from the dashboard's devices, or the API
 * ending every session of an account, ends it on the phone too. It shows two ways. `GET /v1/me` refuses it; or Better Auth,
 * reading the session again, is told there is none and names nobody, while the app is open or
 * before it opens. With nobody in use, the phone's list says which: an account still on it was
 * put aside, as two-step does while it asks another account for its code, and stays; one gone
 * from it is let go; and with nobody to let go of, the first account on the phone takes over.
 */
export function useLetGoOfRefusedSession(): void {
  const queryClient = useQueryClient();
  const { account, isRefused, isRestoring } = useCurrentSession();
  const leave = useLeaveAccount();
  const userId = account?.userId ?? null;
  const lastUserId = useRef<string | null>(null);
  const letGo = useEffectEvent((refused: string) => {
    void leave(refused);
  });
  const settleNobodyInUse = useEffectEvent(async (last: string | null) => {
    const listed = await auth.multiSession.listDeviceSessions();

    // Offline, the phone can't tell, and keeps everything.
    if (listed.error !== null || listed.data.some(({ user }) => user.id === last)) {
      return;
    }

    await (last === null ? takeUpAnother(queryClient, null) : leave(last));
  });
  const refusedId = isRefused ? userId : null;

  useEffect(() => {
    if (refusedId !== null) {
      letGo(refusedId);
    }
  }, [refusedId]);

  useEffect(() => {
    if (isRestoring) {
      return;
    }

    const last = lastUserId.current;

    lastUserId.current = userId;

    if (userId === null) {
      settleNobodyInUse(last).catch(() => undefined);
    }
  }, [userId, isRestoring]);
}

/** What deleting the account came to. `blockedBy` are organisations to hand over or close first. */
export type DeletionResult =
  { outcome: 'deleted' } | { outcome: 'blocked'; blockedBy: string[] } | { outcome: 'failed' };

/**
 * Deleting the account in use, as the dashboard does (decision 767), behind its address typed
 * back. The API refuses while the person alone owns an organisation with something still to come.
 * Deleted, the account goes from the phone too, and the next one takes over.
 */
export function useDeleteAccount(): (confirmEmail: string) => Promise<DeletionResult> {
  const { account } = useCurrentSession();
  const leave = useLeaveAccount();

  return async (confirmEmail) => {
    const result = await attempt(() => meControllerRemove({ client: api, body: { confirmEmail } }));

    if (result.ok) {
      if (account) {
        await leave(account.userId);
      }

      return { outcome: 'deleted' };
    }

    const blockers = accountDeletionBlockersSchema.safeParse(result.meta);

    return blockers.success
      ? { outcome: 'blocked', blockedBy: blockers.data.organizations.map(({ name }) => name) }
      : { outcome: 'failed' };
  };
}
