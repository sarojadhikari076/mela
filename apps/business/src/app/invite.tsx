import {
  attempt,
  invitationsControllerAccept,
  invitationsControllerPreview,
} from '@mela/api-client';
import { invitationPreviewSchema } from '@mela/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { openURL, useLinkingURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslations } from 'use-intl';

import { InviteScreen, type InvitationLook } from '../features/invite/invite-screen';
import { FirstPasswordForm } from '../features/security/first-password-form';
import { useFirstPassword } from '../features/security/use-first-password';
import { DASHBOARD_URL } from '../lib/config';
import { linkFragment } from '../lib/link';
import { deviceAccountsQuery, useSwitchAccount } from '../shared/accounts';
import { heldInvitation, holdInvitation, letInvitationGo } from '../shared/invitation';
import { api, auth, ME_QUERY, PHONE_SCOPE, useCurrentSession } from '../shared/session';

/** The answer to the invitation's link. The phone's, not an account's, and never kept (994). */
async function lookUp(token: string): Promise<InvitationLook> {
  const result = await attempt(() =>
    invitationsControllerPreview({ client: api, body: { token } }),
  );

  if (result.ok) {
    return { state: 'found', invitation: invitationPreviewSchema.parse(result.data) };
  }

  return { state: result.status === 404 ? 'missing' : 'unreachable' };
}

/**
 * An invitation's link, `/invite#token`, at the dashboard's own path (decision 994). Open whoever
 * is signed in: the screen says who it's for, and how to get there from here. While its person
 * signs in, or adds their account, the invitation is held, and opens again once they're in.
 */
export default function InviteRoute() {
  const t = useTranslations('invite');
  const router = useRouter();
  const queryClient = useQueryClient();
  const { account, isSignedIn } = useCurrentSession();
  const switchAccount = useSwitchAccount();
  const token = linkFragment(useLinkingURL()) ?? heldInvitation();

  useEffect(() => {
    if (token !== null) {
      holdInvitation(token);
    }
  }, [token]);

  const look = useQuery({
    queryKey: [PHONE_SCOPE, 'invitation', token],
    queryFn: () => lookUp(token ?? ''),
    enabled: token !== null,
    retry: false,
  });
  const accounts = useQuery({ ...deviceAccountsQuery, enabled: isSignedIn });
  const invitation = look.data?.state === 'found' ? look.data.invitation : null;
  const invitee = accounts.data?.find(
    ({ email, userId }) => email.toLowerCase() === invitation?.email && userId !== account?.userId,
  );

  const join = useMutation({
    mutationFn: async (): Promise<'joined' | 'needsPassword'> => {
      const result = await attempt(
        () => invitationsControllerAccept({ client: api, body: { token: token ?? '' } }),
        t('unreachable'),
      );

      // An account made by a code sets a password first, then joins (decision 1058).
      if (!result.ok && firstPassword.meets(result)) {
        return 'needsPassword';
      }

      if (!result.ok || !result.data) {
        throw new Error(!result.ok && result.status === null ? t('unreachable') : t('joinFailed'));
      }

      await auth.organization.setActive({ organizationId: result.data.id });
      await queryClient.invalidateQueries({ queryKey: ME_QUERY });

      return 'joined';
    },
    onSuccess: (outcome) => {
      if (outcome === 'joined') {
        letInvitationGo();
        router.dismissTo('/');
      }
    },
  });
  const firstPassword = useFirstPassword(() => {
    join.mutate();
  });

  const leave = () => {
    letInvitationGo();

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(isSignedIn ? '/' : '/sign-in');
    }
  };

  return (
    <InviteScreen
      isInviteeOnPhone={invitee !== undefined}
      firstPassword={
        firstPassword.needed ? (
          <FirstPasswordForm {...firstPassword.needed} onSend={firstPassword.send} />
        ) : undefined
      }
      isJoining={join.isPending}
      look={token === null ? { state: 'missing' } : (look.data ?? { state: 'loading' })}
      onAddInvitee={() => {
        router.push({ pathname: '/add-account', params: { email: invitation?.email } });
      }}
      onCreateAccount={() => {
        // The dashboard's own invitation page makes the account and joins in one go.
        void openURL(`${DASHBOARD_URL}/invite#${token ?? ''}`);
      }}
      onJoin={() => {
        join.mutate();
      }}
      onLeave={leave}
      onRetry={() => {
        void look.refetch();
      }}
      onSignInAsInvitee={() => {
        router.push({ pathname: '/sign-in', params: { email: invitation?.email } });
      }}
      onSwitchToInvitee={() => {
        if (invitee) {
          switchAccount.mutate(invitee.sessionToken);
        }
      }}
      problem={join.error?.message ?? null}
      signedInEmail={account?.email ?? null}
    />
  );
}
