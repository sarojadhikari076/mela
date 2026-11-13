'use client';

import { CircleCheck, CircleXmark, Xmark } from '@gravity-ui/icons';
import { DropdownItem, Label, Paragraph } from '@heroui/react';
import {
  platformPayoutsControllerApprove,
  platformPayoutsControllerCancel,
  platformPayoutsControllerFailed,
  platformPayoutsControllerPaid,
} from '@mela/api-client';
import type { PlatformPayout } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { RowMenu } from '../../shared/row-menu';

import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

type Step = 'paid' | 'failed' | 'cancel';

type Dialog = {
  title: (amount: string, organiser: string) => string;
  body: string;
  confirm: string;
  done: string;
  tone: 'accent' | 'danger';
  reasonLabel?: string;
  isReasonOptional?: boolean;
  send: (id: string, reason: string) => Promise<{ response?: Response; error?: unknown }>;
};

const DIALOGS: Record<Step, Dialog> = {
  paid: {
    title: (amount, organiser) => `Did ${amount} reach ${organiser}?`,
    body: 'Enter the reference the bank gave the transfer. The owner and finance are emailed, and Mela’s door fees it netted off are marked settled.',
    confirm: 'It’s paid',
    done: 'Marked paid',
    tone: 'accent',
    reasonLabel: 'The bank’s reference',
    isReasonOptional: true,
    send: (id, reference) =>
      platformPayoutsControllerPaid({ client: browserApi, path: { id }, body: { reference } }),
  },
  failed: {
    title: (amount, organiser) => `The bank refused ${amount} to ${organiser}?`,
    body: 'The money goes back to what is available to them, and the owner is emailed your reason, so they can fix their account details.',
    confirm: 'Mark as not paid',
    done: 'Marked as not paid. The money is back in their balance',
    tone: 'danger',
    send: (id, reason) =>
      platformPayoutsControllerFailed({ client: browserApi, path: { id }, body: { reason } }),
  },
  cancel: {
    title: (amount, organiser) => `Cancel ${amount} to ${organiser}?`,
    body: 'Before it is sent. The money goes back to what is available to them, and the owner is emailed your reason.',
    confirm: 'Cancel the payout',
    done: 'Cancelled. The money is back in their balance',
    tone: 'danger',
    send: (id, reason) =>
      platformPayoutsControllerCancel({ client: browserApi, path: { id }, body: { reason } }),
  },
};

/** What an admin can do next with one payout, by where it is (decision 466). */
const STEPS: Record<PlatformPayout['status'], readonly Step[]> = {
  REQUESTED: ['cancel'],
  APPROVED: ['cancel'],
  SENT: ['paid', 'failed'],
  PAID: [],
  FAILED: [],
  CANCELLED: [],
};

const ITEMS: Record<Step, { label: string; icon: typeof CircleCheck; isDanger?: boolean }> = {
  paid: { label: 'Paid', icon: CircleCheck },
  failed: { label: 'Not paid', icon: CircleXmark, isDanger: true },
  cancel: { label: 'Cancel', icon: Xmark, isDanger: true },
};

type ApprovePayoutProps = { payout: PlatformPayout; amount: string; onClose: () => void };

/** Nothing to explain: approving only lets it go in the next bank file. */
function ApprovePayout({ payout, amount, onClose }: ApprovePayoutProps) {
  const done = useDone();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function approve() {
    setIsBusy(true);

    const failure = await run(() =>
      platformPayoutsControllerApprove({ client: browserApi, path: { id: payout.id } }),
    );

    setIsBusy(false);
    setProblem(failure);

    if (!failure) {
      onClose();
      done('Approved. It goes in the next bank file');
    }
  }

  return (
    <ConfirmSheet
      cancel="Cancel"
      confirm="Approve"
      isPending={isBusy}
      status="accent"
      title={`Approve ${amount} to ${payout.organization.name}?`}
      onClose={onClose}
      onConfirm={() => {
        void approve();
      }}
    >
      <Paragraph size="sm">
        It goes in the next bank file, to {payout.accountName} at {payout.bankName}, account ending{' '}
        {payout.accountNumberLast4}. Only while their identity check is still approved: a changed
        bank account waits for review first. The owner is emailed.
      </Paragraph>
      {problem && <Problem message={problem} />}
    </ConfirmSheet>
  );
}

export type PayoutActionsProps = { payout: PlatformPayout };

/**
 * A payout's next steps, from its row's "⋯" menu. One menu whatever the status, so the column is
 * the same width down the table and a row of two buttons never crowds the amount beside it.
 */
export function PayoutActions({ payout }: PayoutActionsProps) {
  const done = useDone();
  const [asking, setAsking] = useState<Step | 'approve' | null>(null);
  const dialog = asking && asking !== 'approve' ? DIALOGS[asking] : null;
  const amount = formatMoney(payout.amount);
  const steps = STEPS[payout.status];
  const close = () => {
    setAsking(null);
  };

  if (steps.length === 0) {
    return null;
  }

  return (
    <>
      <RowMenu
        label={`${payout.organization.name} payout actions`}
        onAction={(key) => {
          setAsking(key as Step | 'approve');
        }}
      >
        {payout.status === 'REQUESTED' ? (
          <DropdownItem id="approve" textValue="Approve">
            <CircleCheck aria-hidden />
            <Label>Approve</Label>
          </DropdownItem>
        ) : null}
        {steps.map((step) => {
          const { label, icon: Icon, isDanger } = ITEMS[step];

          return (
            <DropdownItem
              key={step}
              id={step}
              textValue={label}
              variant={isDanger ? 'danger' : 'default'}
            >
              <Icon aria-hidden />
              <Label>{label}</Label>
            </DropdownItem>
          );
        })}
      </RowMenu>
      {asking === 'approve' && <ApprovePayout amount={amount} payout={payout} onClose={close} />}
      {dialog && (
        <ReasonDialog
          body={dialog.body}
          confirm={dialog.confirm}
          isReasonOptional={dialog.isReasonOptional}
          reasonLabel={dialog.reasonLabel}
          title={dialog.title(amount, payout.organization.name)}
          tone={dialog.tone}
          onClose={close}
          onConfirm={async (reason) => {
            const failure = await run(() => dialog.send(payout.id, reason));

            if (!failure) {
              done(dialog.done);
            }

            return failure;
          }}
        />
      )}
    </>
  );
}
