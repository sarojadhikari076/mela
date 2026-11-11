'use client';

import { ArrowRightFromSquare, Check } from '@gravity-ui/icons';
import { Button, Heading, Paragraph, Spinner } from '@heroui/react';
import {
  attempt,
  invitationsControllerAccept,
  invitationsControllerPreview,
} from '@mela/api-client';
import type { InvitationPreview } from '@mela/contracts';
import { Problem, useBrowserValue } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { authClient } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';
import { clearInvitationToken, takeInvitationToken } from '../../lib/browser/fragment-token';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useProblem } from '../../lib/browser/use-problem';
import { ButtonLink } from '../../shared/button-link';
import { TextLink } from '../../shared/text-link';

type Loaded = { token: string; invitation: InvitationPreview };

export type MessageProps = { title: string; body: string };

function Message({ title, body }: MessageProps) {
  const t = useTranslations('invite');

  return (
    <div className="flex flex-col gap-3">
      <Heading level={1} className="text-2xl">
        {title}
      </Heading>
      <Paragraph>{body}</Paragraph>
      <Paragraph size="sm">
        <TextLink href="/">{t('goHome')}</TextLink>
      </Paragraph>
    </div>
  );
}

export type InvitationPanelProps = { signedInEmail: string | null };

export function InvitationPanel({ signedInEmail }: InvitationPanelProps) {
  const t = useTranslations('invite');
  const sayProblem = useProblem();
  const roles = useTranslations('roles');
  const { runAuthCall } = useAuthCalls();
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [isGone, setIsGone] = useState(false);
  // Undefined until the browser takes over, because the server can't see a fragment.
  const token = useBrowserValue(takeInvitationToken, undefined);
  const [isJoining, setIsJoining] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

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
  }, [token, t]);

  async function join({ token }: Loaded) {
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

  async function signOut() {
    await runAuthCall(() => authClient.signOut());
    router.refresh();
  }

  if (token === null || isGone) {
    return <Message title={t('missingTitle')} body={t('missingBody')} />;
  }

  if (!loaded) {
    return problem ? <Problem message={problem} /> : <Spinner aria-label={t('loading')} />;
  }

  const { invitation } = loaded;

  if (invitation.state !== 'PENDING') {
    return <Message title={t('closedTitle')} body={t(`closed.${invitation.state}`)} />;
  }

  const isRightAccount = signedInEmail?.toLowerCase() === invitation.email;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Heading level={1} className="text-2xl">
          <Check aria-hidden />
          {t('join', { organisation: invitation.organizationName })}
        </Heading>
        <Paragraph>
          {t('invitedYou', {
            inviter: invitation.inviterName,
            email: invitation.email,
            role: roles(invitation.role),
          })}
        </Paragraph>
      </div>

      {problem && <Problem message={problem} />}

      {isRightAccount && (
        <Button
          fullWidth
          isPending={isJoining}
          onPress={() => {
            void join(loaded);
          }}
        >
          {t('join', { organisation: invitation.organizationName })}
        </Button>
      )}

      {signedInEmail !== null && !isRightAccount && (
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

      {signedInEmail === null && (
        <div className="flex flex-col gap-3">
          <ButtonLink href="/sign-up?next=invite">{t('createAccount')}</ButtonLink>
          <Paragraph size="sm" className="text-center">
            {t.rich('haveAccount', {
              link: (chunks) => <TextLink href="/sign-in?next=invite">{chunks}</TextLink>,
            })}
          </Paragraph>
        </div>
      )}
    </div>
  );
}
