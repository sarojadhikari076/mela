import type { InvitationPreview } from '@mela/contracts';
import { Screen } from '@mela/native/screen';
import { Text } from '@mela/native/text';
import { AuthFrame } from '@mela/native/ui/auth-frame';
import { Icon } from '@mela/native/ui/icon';
import { IconTile } from '@mela/native/ui/icon-tile';
import { Button, SkeletonGroup, Spinner } from 'heroui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslations } from 'use-intl';

import { Notice } from '../../shared/form-parts';
import { OrganisationMark } from '../../shared/organisation-mark';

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
  /**
   * The first-password step, in place of Join, when the account was made by a code and the API
   * asked for a lasting way in first (decision 1058).
   */
  firstPassword?: ReactNode;
};

type ShapedProps = { mark: ReactNode; title: string; body?: string; children?: ReactNode };

/**
 * An invitation's screen, as the app's own sign-in is laid out: its mark, what it is and why,
 * centred, then the way on and the way out under it, within a thumb's reach.
 */
function Shaped({ mark, title, body, children }: ShapedProps) {
  return (
    <AuthFrame lead={body} mark={mark} title={title}>
      {children}
    </AuthFrame>
  );
}

/** The invitation's shape before it's read: its mark, its words and its button, never a spinner. */
function Loading() {
  const t = useTranslations('invite');

  return (
    <Screen>
      <View accessibilityLabel={t('loading')} accessible className="flex-1 justify-center px-5">
        <SkeletonGroup className="items-center gap-5" isLoading>
          <SkeletonGroup.Item className="size-16 rounded-full" />
          <SkeletonGroup.Item className="h-8 w-56 rounded-lg" />
          <SkeletonGroup.Item className="h-4 w-72 rounded-full" />
          <SkeletonGroup.Item className="mt-3 h-12 w-full rounded-full" />
        </SkeletonGroup>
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
      <Button isDisabled={on.isJoining} onPress={on.onJoin} size="lg">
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
      <>
        <Text className="pb-1 text-center text-sm text-muted">
          {t('signedInAsOther', { email: signedInEmail, invitee })}
        </Text>
        {isInviteeOnPhone ? (
          <Button onPress={on.onSwitchToInvitee} size="lg">
            <Icon name="switch" size={18} tone="accent-foreground" />
            <Button.Label>{t('switchTo', { invitee })}</Button.Label>
          </Button>
        ) : (
          <Button onPress={on.onAddInvitee} size="lg">
            <Icon name="addPerson" size={18} tone="accent-foreground" />
            <Button.Label>{t('addInvitee', { invitee })}</Button.Label>
          </Button>
        )}
      </>
    );
  }

  return (
    <>
      <Button onPress={on.onSignInAsInvitee} size="lg">
        {t('signInAs', { invitee })}
      </Button>
      <Text className="pt-2 text-center text-sm text-muted">{t('noAccount')}</Text>
      <Button onPress={on.onCreateAccount} size="lg" variant="secondary">
        <Icon name="link" size={18} tone="accent-soft-foreground" />
        <Button.Label>{t('createOnWeb')}</Button.Label>
      </Button>
    </>
  );
}

/**
 * An invitation to join a team, from its link (decision 994), as the dashboard's `/invite` page
 * shows it: who invited which address to do what, and the way in from wherever the phone is.
 */
export function InviteScreen({
  look,
  problem,
  onRetry,
  onLeave,
  firstPassword,
  ...rest
}: InviteScreenProps) {
  const t = useTranslations('invite');
  const roles = useTranslations('roles');
  const leave = (
    <Button onPress={onLeave} size="lg" variant="ghost">
      {t('notNow')}
    </Button>
  );

  if (look.state === 'loading') {
    return <Loading />;
  }

  if (look.state === 'missing') {
    return (
      <Shaped
        body={t('missingBody')}
        mark={<IconTile name="link" size="lg" tone="warning" />}
        title={t('missingTitle')}
      >
        {leave}
      </Shaped>
    );
  }

  if (look.state === 'unreachable') {
    return (
      <Shaped mark={<IconTile name="offline" size="lg" tone="warning" />} title={t('heading')}>
        <Notice status="danger" title={t('unreachable')} />
        <Button onPress={onRetry} size="lg">
          <Icon name="refresh" size={18} tone="accent-foreground" />
          <Button.Label>{t('tryAgain')}</Button.Label>
        </Button>
        {leave}
      </Shaped>
    );
  }

  const { invitation } = look;

  if (invitation.state !== 'PENDING') {
    return (
      <Shaped
        body={t(`closed.${invitation.state}`)}
        mark={<IconTile name="clock" size="lg" />}
        title={t('closedTitle')}
      >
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
      mark={<OrganisationMark name={invitation.organizationName} size="lg" />}
      title={t('join', { organisation: invitation.organizationName })}
    >
      {problem !== null && <Notice status="danger" title={problem} />}
      {firstPassword ?? <NextStep invitation={invitation} {...rest} />}
      {leave}
    </Shaped>
  );
}
