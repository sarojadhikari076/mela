'use client';

import { ArrowRightFromSquare } from '@gravity-ui/icons';
import { Button, Paragraph, Spinner } from '@heroui/react';
import {
  attempt,
  invitationsControllerAccept,
  invitationsControllerPreview,
} from '@mela/api-client';
import type { InvitationPreview } from '@mela/contracts';
import { Problem, useBrowserValue, PageTitle } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { authClient } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';
import { clearInvitationToken, takeInvitationToken } from '../../lib/browser/fragment-token';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useProblem } from '../../lib/browser/use-problem';
import { SignInForm } from '../../shared/sign-in/sign-in-form';
import { TextLink } from '../../shared/text-link';

type Loaded = { token: string; invitation: InvitationPreview };

export type MessageProps = { title: string; body: string };

function Message({ title, body }: MessageProps) {
  const t = useTranslations('invite');

  return (
    <div className="flex flex-col gap-3">
      <PageTitle density="app">{title}</PageTitle>
      <Paragraph>{body}</Paragraph>
      <Paragraph size="sm">
        <TextLink href="/">{t('goHome')}</TextLink>
      </Paragraph>
    </div>
  );
}

export type JoinStepProps = { loaded: Loaded };

/** Joining, for the invited address, signed in however it signs in (ADR 0015). */
function JoinStep({ loaded }: JoinStepProps) {
  const t = useTranslations('invite');
  const sayProblem = useProblem();
  const { runAuthCall } = useAuthCalls();
  const router = useRouter();
  const [isJoining, setIsJoining] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { token, invitation } = loaded;

  async function join() {
    setIsJoining(true);
    setProblem(null);

    const result = await attempt(
      () => invitationsControllerAccept({ client: browserApi, body: { token } }),
      t('unreachable'),
    );

    if (result.ok && result.data) {
      const organizationId = result.data.id;

      clearInvitationToken();
      await runAuthCall(() => authClient.organization.setActive({ organizationId }));
      router.replace('/');
      router.refresh();
    } else if (!result.ok) {
      setProblem(sayProblem(result, t('unreachable')));
    }

    setIsJoining(false);
  }

  return (
    <>
      {problem && <Problem message={problem} />}
      <Button
        fullWidth
        isPending={isJoining}
        onPress={() => {
          void join();
        }}
      >
        {t('join', { organisation: invitation.organizationName })}
      </Button>
    </>
  );
}

export type UnreachedProps = { message: string; onRetry: () => void };

/** The invitation couldn't be read: what went wrong, and the way to try again (decision 1070). */
function Unreached({ message, onRetry }: UnreachedProps) {
  const common = useTranslations('common');

  return (
    <div className="flex flex-col items-start gap-3">
      <Problem message={message} />
      <Button variant="secondary" onPress={onRetry}>
        {common('tryAgain')}
      </Button>
    </div>
  );
}

export type InvitationPanelProps = { signedInEmail: string | null };

export function InvitationPanel({ signedInEmail }: InvitationPanelProps) {
  const t = useTranslations('invite');
  const roles = useTranslations('roles');
  const { runAuthCall } = useAuthCalls();
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [isGone, setIsGone] = useState(false);
  // Undefined until the browser takes over, because the server can't see a fragment.
  const token = useBrowserValue(takeInvitationToken, undefined);
  const [problem, setProblem] = useState<string | null>(null);
  // Each Try again reads the invitation once more (decision 1070).
  const [tries, setTries] = useState(0);

  useEffect(() => {
    if (!token) {
      return;
    }

    void attempt(
      () => invitationsControllerPreview({ client: browserApi, body: { token } }),
      t('unreachable'),
    ).then((result) => {
      if (result.ok && result.data) {
        setLoaded({ token, invitation: result.data });
      } else if (!result.ok && result.status === 404) {
        setIsGone(true);
      } else {
        setProblem(t('unreachable'));
      }
    });
  }, [token, t, tries]);

  async function signOut() {
    await runAuthCall(() => authClient.signOut());
    router.refresh();
  }

  if (token === null || isGone) {
    return <Message title={t('missingTitle')} body={t('missingBody')} />;
  }

  if (!loaded) {
    return problem ? (
      <Unreached
        message={problem}
        onRetry={() => {
          setProblem(null);
          setTries((count) => count + 1);
        }}
      />
    ) : (
      <Spinner aria-label={t('loading')} />
    );
  }

  const { invitation } = loaded;

  if (invitation.state !== 'PENDING') {
    return <Message title={t('closedTitle')} body={t(`closed.${invitation.state}`)} />;
  }

  const isRightAccount = signedInEmail?.toLowerCase() === invitation.email;
  const invitedYou = t('invitedYou', {
    inviter: invitation.inviterName,
    email: invitation.email,
    role: roles(invitation.role),
  });

  // Signed out: the code to the invited address signs in, or makes the account, here, and the
  // page comes back with the way to join (ADR 0015).
  if (signedInEmail === null) {
    return (
      <SignInForm
        email={invitation.email}
        heading={t('join', { organisation: invitation.organizationName })}
        lead={invitedYou}
        next="/invite"
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <PageTitle density="app">
          {t('join', { organisation: invitation.organizationName })}
        </PageTitle>
        <Paragraph>{invitedYou}</Paragraph>
      </div>

      {isRightAccount ? (
        <JoinStep loaded={loaded} />
      ) : (
        <div className="flex flex-col gap-3">
          <Paragraph size="sm">
            {t('signedInAs', { email: signedInEmail, invitee: invitation.email })}
          </Paragraph>
          <Button
            fullWidth
            variant="secondary"
            onPress={() => {
              void signOut();
            }}
          >
            <ArrowRightFromSquare aria-hidden />
            {t('signOut')}
          </Button>
        </div>
      )}
    </div>
  );
}
