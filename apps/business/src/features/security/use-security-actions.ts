import { attempt, mySessionsControllerRevoke } from '@mela/api-client';
import { runAuthCallWith, type SignedInDevice } from '@mela/contracts';
import { confirm } from '@mela/native/action-menu';
import { useToast } from '@mela/native/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'use-intl';

import { requestPasswordReset } from '../../shared/password-reset';
import { useProblem } from '../../shared/problem';
import { api, auth } from '../../shared/session';
import { useAuthMessages } from '../../shared/use-auth-messages';

import { securityKey, type ConnectedAccount } from './security-queries';

type SecurityActionsArgs = { email: string; devices: readonly SignedInDevice[] | undefined };

/**
 * What Settings › Security changes (decision 1017), each asking first, saying how it went, and the
 * screen read again after: a sign-in way disconnected, a password link emailed, a device or every
 * other device signed out.
 */
export function useSecurityActions({ email, devices }: SecurityActionsArgs) {
  const t = useTranslations('security');
  const words = useTranslations('securityApp');
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const messages = useAuthMessages();
  const sayProblem = useProblem();

  const finish = async (problem: string | null, done: string) => {
    if (problem === null) {
      await queryClient.invalidateQueries({ queryKey: securityKey });
      toast.show({ variant: 'success', label: done });
    } else {
      toast.show({ variant: 'danger', label: problem });
    }
  };
  const ask = (title: string, message: string, yes: string, onYes: () => Promise<void>) => {
    confirm({
      title,
      message,
      yes,
      no: words('keep'),
      onYes: () => {
        void onYes();
      },
    });
  };

  return {
    disconnect: ({ provider, accountId }: ConnectedAccount) => {
      const name = provider === 'google' ? 'Google' : 'Apple';

      ask(
        words('disconnectTitle', { provider: name }),
        words('disconnectBody', { provider: name }),
        words('disconnect'),
        async () => {
          const problem = await runAuthCallWith(() => auth.unlinkAccount({ accountId }), messages);

          await finish(problem, t('connected.disconnected', { provider: name }));
        },
      );
    },
    emailPasswordLink: () => {
      confirm({
        title: words('linkTitle'),
        message: email,
        yes: words('send'),
        no: words('keep'),
        isDestructive: false,
        onYes: () => {
          void requestPasswordReset(auth, email, messages).then((problem) =>
            finish(problem, t('password.linkSent', { email })),
          );
        },
      });
    },
    signOutDevice: (device: SignedInDevice) => {
      const name = device.browser ?? device.os ?? t('devices.unknown');

      ask(
        words('signOutTitle', { device: name }),
        words('signOutBody'),
        t('devices.signOut'),
        async () => {
          const result = await attempt(() =>
            mySessionsControllerRevoke({ client: api, path: { sessionId: device.id } }),
          );

          await finish(
            result.ok ? null : sayProblem(result),
            t('devices.signedOut', { device: name }),
          );
        },
      );
    },
    signOutOthers: () => {
      const count = (devices ?? []).filter(({ isCurrent }) => !isCurrent).length;

      ask(
        t('devices.othersTitle'),
        t('devices.othersBody', { count }),
        t('devices.signOut'),
        async () => {
          const problem = await runAuthCallWith(() => auth.revokeOtherSessions(), messages);

          await finish(problem, t('devices.othersDone'));
        },
      );
    },
  };
}
