'use client';

import { PaperPlane, Xmark } from '@gravity-ui/icons';
import { Card, Chip, DropdownItem, Heading, Label, toast } from '@heroui/react';
import {
  attempt,
  invitationsControllerResend,
  invitationsControllerRevoke,
} from '@mela/api-client';
import type { InvitationView } from '@mela/contracts';
import { languageOf } from '@mela/contracts';
import { formatDateIn } from '@mela/i18n';
import { useRouter } from 'next/navigation';
import { useLocale, useTimeZone, useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { RowMenu } from '../../shared/row-menu';

type InvitationRowProps = {
  invitation: InvitationView;
  onResend: () => void;
  onWithdraw: () => void;
};

function InvitationRow({ invitation, onResend, onWithdraw }: InvitationRowProps) {
  const t = useTranslations('team.pending');
  const roles = useTranslations('roles');
  const language = languageOf(useLocale());
  const timeZone = useTimeZone();

  return (
    <li
      aria-label={invitation.email}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-4"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-sm font-medium">{invitation.email}</span>
        <span className="text-xs text-muted">
          {invitation.state === 'PENDING'
            ? t('invitedByExpires', {
                role: roles(invitation.role),
                name: invitation.invitedBy,
                date: formatDateIn(invitation.expiresAt, { language, timeZone }),
              })
            : t('invitedBy', { role: roles(invitation.role), name: invitation.invitedBy })}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {invitation.state === 'EXPIRED' && (
          <Chip color="warning" size="sm" variant="soft">
            {t('expired')}
          </Chip>
        )}
        <RowMenu
          label={t('actions', { email: invitation.email })}
          onAction={(key) => {
            (key === 'resend' ? onResend : onWithdraw)();
          }}
        >
          <DropdownItem id="resend" textValue={t('resend')}>
            <PaperPlane aria-hidden />
            <Label>{t('resend')}</Label>
          </DropdownItem>
          <DropdownItem id="withdraw" textValue={t('withdraw')} variant="danger">
            <Xmark aria-hidden />
            <Label>{t('withdraw')}</Label>
          </DropdownItem>
        </RowMenu>
      </div>
    </li>
  );
}

export type PendingInvitationsProps = {
  organizationId: string;
  invitations: InvitationView[];
};

export function PendingInvitations({ organizationId, invitations }: PendingInvitationsProps) {
  const t = useTranslations('team.pending');
  const sayProblem = useProblem();
  const keep = useTranslations('team');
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
      toast.danger(sayProblem(result));
      return;
    }

    toast.success(t('resent', { email }));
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
      return sayProblem(result);
    }

    toast.success(t('withdrawn'));
    router.refresh();

    return null;
  }

  return (
    <section aria-label={t('heading')} className="flex flex-col gap-3">
      <Heading level={2} className="text-base font-semibold">
        {t('heading')}
      </Heading>
      <Card className="p-0">
        <ul className="divide-y divide-separator">
          {invitations.map((invitation) => (
            <InvitationRow
              key={invitation.id}
              invitation={invitation}
              onResend={() => void resend(invitation)}
              onWithdraw={() => {
                setRevoking(invitation);
              }}
            />
          ))}
        </ul>
      </Card>
      {revoking && (
        <ConfirmDialog
          body={t('withdrawBody', { email: revoking.email })}
          cancel={keep('keep')}
          confirm={t('withdrawConfirm')}
          title={t('withdrawTitle')}
          onClose={() => {
            setRevoking(null);
          }}
          onConfirm={() => revoke(revoking)}
        />
      )}
    </section>
  );
}
