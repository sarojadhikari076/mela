import type { InvitationPreview } from '@mela/contracts';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { Button, LinkButton, Spinner } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';

/** What the invitation's link came to, as the API answered it. */
export type InvitationLook =
  | { state: 'loading' }
  | { state: 'missing' }
  | { state: 'unreachable' }
  | { state: 'found'; invitation: InvitationPreview };

export type InviteScreenProps = {
  look: InvitationLook;
  /** Who the phone is signed in as now, if anyone. */
  signedInEmail: string | null;
  /** The invitation's own account is signed in on this phone, though not the one in use. */
  isInviteeOnPhone: boolean;
  isJoining: boolean;
  problem: string | null;
  onJoin: () => void;
  onSwitchToInvitee: () => void;
  onAddInvitee: () => void;
  onSignInAsInvitee: () => void;
  onCreateAccount: () => void;
  onRetry: () => void;
  onLeave: () => void;
};

type ShapedProps = { title: string; body?: string; children?: ReactNode };

function Shaped({ title, body, children }: ShapedProps) {
  return (
    <Screen>
      <View className="flex-1 justify-center gap-8 p-6">
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-3xl font-bold text-foreground">
            {title}
          </Text>
          {body !== undefined && <Text className="text-base text-muted">{body}</Text>}
        </View>
        {children}
      </View>
    </Screen>
  );
}

type NextStepProps = Pick<
  InviteScreenProps,
  | 'signedInEmail'
  | 'isInviteeOnPhone'
  | 'isJoining'
  | 'onJoin'
  | 'onSwitchToInvitee'
  | 'onAddInvitee'
  | 'onSignInAsInvitee'
  | 'onCreateAccount'
> & { invitation: InvitationPreview };

/** The one thing to do next, which depends on who, if anyone, the phone is signed in as. */
function NextStep({ invitation, signedInEmail, isInviteeOnPhone, ...on }: NextStepProps) {
  const t = useTranslations('invite');
  const invitee = invitation.email;

  if (signedInEmail?.toLowerCase() === invitee) {
    return (
      <Button isDisabled={on.isJoining} onPress={on.onJoin}>
        {on.isJoining ? (
          <Spinner size="sm" />
        ) : (
          t('join', { organisation: invitation.organizationName })
        )}
      </Button>
    );
  }

  if (signedInEmail !== null) {
    return (
      <View className="gap-3">
        <Text className="text-base text-muted">
          {t('signedInAsOther', { email: signedInEmail, invitee })}
        </Text>
        {isInviteeOnPhone ? (
          <Button onPress={on.onSwitchToInvitee}>{t('switchTo', { invitee })}</Button>
        ) : (
          <Button onPress={on.onAddInvitee}>{t('addInvitee', { invitee })}</Button>
        )}
      </View>
    );
  }

  return (
    <View className="gap-3">
      <Button onPress={on.onSignInAsInvitee}>{t('signInAs', { invitee })}</Button>
      <Text className="text-sm text-muted">{t('noAccount')}</Text>
      <Button onPress={on.onCreateAccount} variant="secondary">
        {t('createOnWeb')}
      </Button>
    </View>
  );
}

/**
 * An invitation to join a team, from its link (decision 994), as the dashboard's `/invite` page
 * shows it: who invited which address to do what, and the way in from wherever the phone is.
 */
export function InviteScreen({ look, problem, onRetry, onLeave, ...rest }: InviteScreenProps) {
  const t = useTranslations('invite');
  const roles = useTranslations('roles');
  const leave = (
    <LinkButton className="self-start" onPress={onLeave} size="sm">
      {t('notNow')}
    </LinkButton>
  );

  if (look.state === 'loading') {
    return (
      <Screen>
        <View accessibilityLabel={t('loading')} className="flex-1 items-center justify-center">
          <Spinner />
        </View>
      </Screen>
    );
  }

  if (look.state === 'missing') {
    return (
      <Shaped body={t('missingBody')} title={t('missingTitle')}>
        {leave}
      </Shaped>
    );
  }

  if (look.state === 'unreachable') {
    return (
      <Shaped title={t('heading')}>
        <Notice status="danger" title={t('unreachable')} />
        <Button onPress={onRetry} variant="secondary">
          {t('tryAgain')}
        </Button>
        {leave}
      </Shaped>
    );
  }

  const { invitation } = look;

  if (invitation.state !== 'PENDING') {
    return (
      <Shaped body={t(`closed.${invitation.state}`)} title={t('closedTitle')}>
        {leave}
      </Shaped>
    );
  }

  return (
    <Shaped
      body={t('invitedYou', {
        inviter: invitation.inviterName,
        email: invitation.email,
        role: roles(invitation.role),
      })}
      title={t('join', { organisation: invitation.organizationName })}
    >
      {problem !== null && <Notice status="danger" title={problem} />}
      <NextStep invitation={invitation} {...rest} />
      {leave}
    </Shaped>
  );
}
