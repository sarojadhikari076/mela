'use client';

import { ArrowRightFromSquare, Check } from '@gravity-ui/icons';
import { Button, Heading, Paragraph, Spinner } from '@heroui/react';
import { invitationsControllerAccept, invitationsControllerPreview } from '@ticketpulse/api-client';
import type { InvitationPreview } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { authClient, runAuthCall } from '../../lib/auth-client';
import { browserApi } from '../../lib/browser-api';
import { clearInvitationToken, takeInvitationToken } from '../../lib/invitation-link';
import { ROLE_LABELS } from '../../lib/roles';
import { ButtonLink } from '../button-link';
import { FormError } from '../form-error';
import { TextLink } from '../text-link';

const UNREACHABLE = "We couldn't reach the server. Check your connection and try again.";

const CLOSED_MESSAGES = {
  EXPIRED: 'This invitation has expired. Ask whoever invited you to send a new one.',
  REVOKED: 'This invitation was withdrawn. Ask your organisation’s owner if you still need access.',
  ACCEPTED: 'This invitation has already been used.',
} as const;

const noSubscription = () => () => undefined;
const notOnTheServer = () => undefined;

type Loaded = { token: string; invitation: InvitationPreview };

function Message({ title, body }: { title: string; body: string }) {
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

export function InvitationPanel({ signedInEmail }: { signedInEmail: string | null }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [isGone, setIsGone] = useState(false);
  // Undefined until the browser takes over, because the server can't see a fragment.
  const token = useSyncExternalStore(noSubscription, takeInvitationToken, notOnTheServer);
  const [isJoining, setIsJoining] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      return;
    }

    void invitationsControllerPreview({ client: browserApi, body: { token } })
      .then(({ data, response }) => {
        if (data) {
          setLoaded({ token, invitation: data });
        } else if (response?.status === 404) {
          setIsGone(true);
        } else {
          setProblem(UNREACHABLE);
        }
      })
      .catch(() => {
        setProblem(UNREACHABLE);
      });
  }, [token]);

  async function join({ token }: Loaded) {
    setIsJoining(true);
    setProblem(null);

    try {
      const { data, error } = await invitationsControllerAccept({
        client: browserApi,
        body: { token },
      });

      if (!data) {
        setProblem((error as { title?: string } | undefined)?.title ?? UNREACHABLE);
        return;
      }

      clearInvitationToken();
      await runAuthCall(() => authClient.organization.setActive({ organizationId: data.id }));
      router.replace('/');
      router.refresh();
    } catch {
      setProblem(UNREACHABLE);
    } finally {
      setIsJoining(false);
    }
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
          {ROLE_LABELS[invitation.role]}.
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
