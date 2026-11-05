'use client';

import { PaperPlane, Xmark } from '@gravity-ui/icons';
import { Button, Card, Chip, Heading, toast } from '@heroui/react';
import {
  attempt,
  invitationsControllerResend,
  invitationsControllerRevoke,
} from '@ticketpulse/api-client';
import type { InvitationView } from '@ticketpulse/contracts';
import { ORGANIZATION_ROLE_LABELS } from '@ticketpulse/contracts';
import { formatDate } from '@ticketpulse/i18n';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';

export type PendingInvitationsProps = {
  organizationId: string;
  invitations: InvitationView[];
};

export function PendingInvitations({ organizationId, invitations }: PendingInvitationsProps) {
  const router = useRouter();
  const [revoking, setRevoking] = useState<InvitationView | null>(null);

  async function resend({ id, email }: InvitationView) {
    const result = await attempt(() =>
      invitationsControllerResend({
        client: browserApi,
        path: { orgId: organizationId, invitationId: id },
      }),
    );

    if (!result.ok) {
      toast.danger(result.message);
      return;
    }

    toast.success(`Sent a new invitation to ${email}`);
    router.refresh();
  }

  async function revoke({ id }: InvitationView): Promise<string | null> {
    const result = await attempt(() =>
      invitationsControllerRevoke({
        client: browserApi,
        path: { orgId: organizationId, invitationId: id },
      }),
    );

    if (!result.ok) {
      return result.message;
    }

    toast.success('Invitation withdrawn');
    router.refresh();

    return null;
  }

  return (
    <section aria-label="Pending invitations" className="flex flex-col gap-3">
      <Heading level={2} className="text-base font-semibold">
        Pending invitations
      </Heading>
      <Card className="p-0">
        <ul className="divide-y divide-separator">
          {invitations.map((invitation) => (
            <li
              key={invitation.id}
              aria-label={invitation.email}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-medium">{invitation.email}</span>
                <span className="text-xs text-muted">
                  {ORGANIZATION_ROLE_LABELS[invitation.role]} · Invited by {invitation.invitedBy}
                  {invitation.state === 'PENDING' &&
                    ` · Expires ${formatDate(invitation.expiresAt)}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {invitation.state === 'EXPIRED' && (
                  <Chip color="warning" size="sm" variant="soft">
                    Expired
                  </Chip>
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    void resend(invitation);
                  }}
                >
                  <PaperPlane aria-hidden />
                  Resend
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => {
                    setRevoking(invitation);
                  }}
                >
                  <Xmark aria-hidden />
                  Withdraw
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
      {revoking && (
        <ConfirmDialog
          body={`The link sent to ${revoking.email} stops working straight away.`}
          confirm="Withdraw invitation"
          title="Withdraw this invitation?"
          onClose={() => {
            setRevoking(null);
          }}
          onConfirm={() => revoke(revoking)}
        />
      )}
    </section>
  );
}
