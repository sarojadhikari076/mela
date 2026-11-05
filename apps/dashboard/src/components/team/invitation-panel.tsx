'use client';

import { ArrowRightFromSquare, Check } from '@gravity-ui/icons';
import { Button, Heading, Paragraph, Spinner } from '@heroui/react';
import {
  attempt,
  invitationsControllerAccept,
  invitationsControllerPreview,
} from '@ticketpulse/api-client';
import { ORGANIZATION_ROLE_LABELS } from '@ticketpulse/contracts';
import type { InvitationPreview } from '@ticketpulse/contracts';
import { useBrowserValue } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { browserApi } from '../../lib/browser/browser-api';
import { clearInvitationToken, takeInvitationToken } from '../../lib/browser/fragment-token';
import { ButtonLink } from '../../shared/button-link';
import { FormError } from '../../shared/forms/form-error';
import { TextLink } from '../../shared/text-link';

const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";

const CLOSED_MESSAGES = {
  EXPIRED: 'This invitation has expired. Ask whoever invited you to send a new one.',
  REVOKED: 'This invitation was withdrawn. Ask your organisation’s owner if you still need access.',
  ACCEPTED: 'This invitation has already been used.',
} as const;

type Loaded = { token: string; invitation: InvitationPreview };

export type MessageProps = { title: string; body: string };

function Message({ title, body }: MessageProps) {
  return (
    <div className="flex flex-col gap-3">
      <Heading level={1} className="text-2xl">
        {title}
      </Heading>
      <Paragraph>{body}</Paragraph>
      <Paragraph size="sm">
        <TextLink href="/">Go to TicketPulse</TextLink>
      </Paragraph>
    </div>
  );
}

export type InvitationPanelProps = { signedInEmail: string | null };

export function InvitationPanel({ signedInEmail }: InvitationPanelProps) {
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
      UNREACHABLE,
    ).then((result) => {
      if (result.ok && result.data) {
        setLoaded({ token, invitation: result.data });
      } else if (!result.ok && result.status === 404) {
        setIsGone(true);
      } else {
        setProblem(UNREACHABLE);
      }
    });
  }, [token]);

  async function join({ token }: Loaded) {
    setIsJoining(true);
    setProblem(null);

    const result = await attempt(
      () => invitationsControllerAccept({ client: browserApi, body: { token } }),
      UNREACHABLE,
    );

    if (result.ok && result.data) {
      const organizationId = result.data.id;

      clearInvitationToken();
      await runAuthCall(() => authClient.organization.setActive({ organizationId }));
      router.replace('/');
      router.refresh();
    } else if (!result.ok) {
      setProblem(result.message);
    }

    setIsJoining(false);
  }

  async function signOut() {
    await runAuthCall(() => authClient.signOut());
    router.refresh();
  }

  if (token === null || isGone) {
    return (
      <Message
        title="We can't find that invitation"
        body="The link may be incomplete, or a newer invitation may have replaced it. Ask for a new one."
      />
    );
  }

  if (!loaded) {
    return problem ? (
      <FormError message={problem} />
    ) : (
      <Spinner aria-label="Loading your invitation" />
    );
  }

  const { invitation } = loaded;

  if (invitation.state !== 'PENDING') {
    return <Message title="This invitation has closed" body={CLOSED_MESSAGES[invitation.state]} />;
  }

  const isRightAccount = signedInEmail?.toLowerCase() === invitation.email;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Heading level={1} className="text-2xl">
          <Check aria-hidden />
          Join {invitation.organizationName}
        </Heading>
        <Paragraph>
          {invitation.inviterName} invited {invitation.email} to join as{' '}
          {ORGANIZATION_ROLE_LABELS[invitation.role]}.
        </Paragraph>
      </div>

      {problem && <FormError message={problem} />}

      {isRightAccount && (
        <Button
          fullWidth
          isPending={isJoining}
          onPress={() => {
            void join(loaded);
          }}
        >
          Join {invitation.organizationName}
        </Button>
      )}

      {signedInEmail !== null && !isRightAccount && (
        <div className="flex flex-col gap-3">
          <Paragraph size="sm">
            You&apos;re signed in as {signedInEmail}. Sign out, then use {invitation.email}.
          </Paragraph>
          <Button
            fullWidth
            variant="secondary"
            onPress={() => {
              void signOut();
            }}
          >
            <ArrowRightFromSquare aria-hidden />
            Sign out
          </Button>
        </div>
      )}

      {signedInEmail === null && (
        <div className="flex flex-col gap-3">
          <ButtonLink href="/sign-up?next=invite">Create an account</ButtonLink>
          <Paragraph size="sm" className="text-center">
            Already have one? <TextLink href="/sign-in?next=invite">Sign in</TextLink>
          </Paragraph>
        </div>
      )}
    </div>
  );
}
