import {
  invitationsControllerResend,
  invitationsControllerRevoke,
  organizationsControllerRemoveMember,
} from '@mela/api-client';
import type { InvitationView, Member } from '@mela/contracts';
import { confirm, showMenu } from '@mela/native/action-menu';
import type { RowAction } from '@mela/native/ui/row-actions';
import { useRouter } from 'expo-router';
import { useTranslations } from 'use-intl';

import type { RowActionSet } from '../../shared/row-action-set';
import { api } from '../../shared/session';

import { useTeamCall } from './use-team-call';

/**
 * What a member's and an invitation's menu does on Settings › Team (decision 1018): change a role
 * in its own sheet, send an invitation again, and remove someone or withdraw an invitation, each of
 * those two asking first. The same actions are a row's long-press menu and swipes (decision 1082),
 * so the tap's menu and those never differ.
 */
export function useTeamMenus(orgId: string) {
  const t = useTranslations('team');
  const row = useTranslations('team.row');
  const router = useRouter();
  const call = useTeamCall(orgId);

  const invitationActions = ({ id, email }: InvitationView): RowActionSet => {
    const resend: RowAction = {
      label: t('pending.resend'),
      icon: 'send',
      tone: 'accent',
      onPress: () => {
        void call(
          () => invitationsControllerResend({ client: api, path: { orgId, invitationId: id } }),
          t('pending.resent', { email }),
        );
      },
    };
    const withdraw: RowAction = {
      label: t('pending.withdraw'),
      icon: 'close',
      isDestructive: true,
      onPress: () => {
        confirm({
          title: t('pending.withdrawTitle'),
          message: t('pending.withdrawBody', { email }),
          yes: t('pending.withdrawConfirm'),
          no: t('keep'),
          onYes: () => {
            void call(
              () => invitationsControllerRevoke({ client: api, path: { orgId, invitationId: id } }),
              t('pending.withdrawn'),
            );
          },
        });
      },
    };

    return {
      menu: [resend, withdraw],
      swipes: [
        { ...resend, label: row('resend') },
        { ...withdraw, label: row('withdraw') },
      ],
    };
  };

  const memberActions = ({ id, name, role: theirs }: Member): RowActionSet => {
    const changeRole: RowAction = {
      label: t('members.changeRole'),
      icon: 'key',
      tone: 'accent',
      onPress: () => {
        router.push({ pathname: '/team-role', params: { id, name, role: theirs } });
      },
    };
    const remove: RowAction = {
      label: t('members.remove'),
      icon: 'delete',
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
                organizationsControllerRemoveMember({ client: api, path: { orgId, memberId: id } }),
              t('members.removed', { name }),
            );
          },
        });
      },
    };

    return {
      menu: [changeRole, remove],
      swipes: [
        { ...changeRole, label: row('role') },
        { ...remove, label: row('remove') },
      ],
    };
  };

  return {
    invitationActions,
    memberActions,
    openInvitation: (invitation: InvitationView) => {
      showMenu({
        title: invitation.email,
        cancel: t('keep'),
        actions: invitationActions(invitation).menu,
      });
    },
    openMember: (member: Member) => {
      showMenu({ title: member.name, cancel: t('keep'), actions: memberActions(member).menu });
    },
  };
}
