import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from 'heroui-native';
import { useTranslations } from 'use-intl';

import { auth, PHONE_SCOPE, startAfresh, useCurrentSession, type SignedInAccount } from './session';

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

    return (answer.data ?? [])
      .map(({ session, user }) => ({
        sessionToken: session.token,
        userId: user.id,
        name: user.name,
        email: user.email,
      }))
      .sort((one, other) => one.name.localeCompare(other.name));
  },
});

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
        await startAfresh(queryClient);
        await queryClient.invalidateQueries({ queryKey: deviceAccountsQuery.queryKey });
      }
    },
    onError: () => {
      toast.show({ variant: 'danger', label: t('signOutFailed') });
    },
  });
}
