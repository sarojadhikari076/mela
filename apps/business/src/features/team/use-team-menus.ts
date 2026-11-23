import {
  invitationsControllerResend,
  invitationsControllerRevoke,
  organizationsControllerRemoveMember,
} from '@mela/api-client';
import type { InvitationView, Member } from '@mela/contracts';
import { confirm, showMenu } from '@mela/native/action-menu';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import { api } from '../../shared/session';

import { useTeamCall } from './use-team-call';

/**
 * What a member's and an invitation's menu does on Settings › Team (decision 1018): change a role
 * in its own sheet, send an invitation again, and remove someone or withdraw an invitation, each of
 * those two asking first.
 */
export function useTeamMenus(orgId: string) {
  const t = useTranslations('team');
  const router = useRouter();
  const call = useTeamCall(orgId);

  return {
    openInvitation: ({ id, email }: InvitationView) => {
      showMenu({
        title: email,
        cancel: t('keep'),
        actions: [
          {
            label: t('pending.resend'),
            onPress: () => {
              void call(
                () =>
                  invitationsControllerResend({
                    client: api,
                    path: { orgId, invitationId: id },
                  }),
                t('pending.resent', { email }),
              );
            },
          },
          {
            label: t('pending.withdraw'),
            isDestructive: true,
            onPress: () => {
              confirm({
                title: t('pending.withdrawTitle'),
                message: t('pending.withdrawBody', { email }),
                yes: t('pending.withdrawConfirm'),
                no: t('keep'),
                onYes: () => {
                  void call(
                    () =>
                      invitationsControllerRevoke({
                        client: api,
                        path: { orgId, invitationId: id },
                      }),
                    t('pending.withdrawn'),
                  );
                },
              });
            },
          },
        ],
      });
    },
    openMember: ({ id, name, role: theirs }: Member) => {
      showMenu({
        title: name,
        cancel: t('keep'),
        actions: [
          {
            label: t('members.changeRole'),
            onPress: () => {
              router.push({ pathname: '/team-role', params: { id, name, role: theirs } });
            },
          },
          {
            label: t('members.remove'),
            isDestructive: true,
            onPress: () => {
              confirm({
                title: t('members.removeTitle', { name }),
                message: t('members.removeBody', { name }),
                yes: t('members.remove'),
                no: t('keep'),
                onYes: () => {
                  void call(
                    () =>
                      organizationsControllerRemoveMember({
                        client: api,
                        path: { orgId, memberId: id },
                      }),
                    t('members.removed', { name }),
                  );
                },
              });
            },
          },
        ],
      });
    },
  };
}
