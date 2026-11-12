'use client';

import { CircleCheck, CircleXmark, Xmark } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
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

const BUTTONS: Record<
  Step,
  { label: string; icon: typeof CircleCheck; variant: 'primary' | 'tertiary' }
> = {
  paid: { label: 'Paid', icon: CircleCheck, variant: 'primary' },
  failed: { label: 'Not paid', icon: CircleXmark, variant: 'tertiary' },
  cancel: { label: 'Cancel', icon: Xmark, variant: 'tertiary' },
};

type ApprovePayoutProps = { payout: PlatformPayout; amount: string };

/** Nothing to explain: approving only lets it go in the next bank file. */
function ApprovePayout({ payout, amount }: ApprovePayoutProps) {
  const done = useDone();
  const [isOpen, setIsOpen] = useState(false);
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
      setIsOpen(false);
      done('Approved. It goes in the next bank file');
    }
  }

  return (
    <>
      <Button
        size="sm"
        onPress={() => {
          setProblem(null);
          setIsOpen(true);
        }}
      >
        <CircleCheck aria-hidden />
        Approve
      </Button>
      {isOpen && (
        <ConfirmSheet
          cancel="Cancel"
          confirm="Approve"
          isPending={isBusy}
          status="accent"
          title={`Approve ${amount} to ${payout.organization.name}?`}
          onClose={() => {
            setIsOpen(false);
          }}
          onConfirm={() => {
            void approve();
          }}
        >
          <Paragraph size="sm">
            It goes in the next bank file, to {payout.accountName} at {payout.bankName}, account
            ending {payout.accountNumberLast4}. Only while their identity check is still approved: a
            changed bank account waits for review first. The owner is emailed.
          </Paragraph>
          {problem && <Problem message={problem} />}
        </ConfirmSheet>
      )}
    </>
  );
}

export type PayoutActionsProps = { payout: PlatformPayout };

export function PayoutActions({ payout }: PayoutActionsProps) {
  const done = useDone();
  const [asking, setAsking] = useState<Step | null>(null);
  const dialog = asking && DIALOGS[asking];
  const amount = formatMoney(payout.amount);

  return (
    <>
      <div className="flex justify-end gap-2">
        {payout.status === 'REQUESTED' && <ApprovePayout amount={amount} payout={payout} />}
        {STEPS[payout.status].map((step) => {
          const { label, icon: Icon, variant } = BUTTONS[step];

          return (
            <Button
              key={step}
              size="sm"
              variant={variant}
              onPress={() => {
                setAsking(step);
              }}
            >
              <Icon aria-hidden />
              {label}
            </Button>
          );
        })}
      </div>
      {dialog && (
        <ReasonDialog
          body={dialog.body}
          confirm={dialog.confirm}
          isReasonOptional={dialog.isReasonOptional}
          reasonLabel={dialog.reasonLabel}
          title={dialog.title(amount, payout.organization.name)}
          tone={dialog.tone}
          onClose={() => {
            setAsking(null);
          }}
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
