'use client';

import { CircleCheck, CircleXmark, Eye, PencilToSquare } from '@gravity-ui/icons';
import { Button, ButtonGroup, Paragraph } from '@heroui/react';
import {
  platformOrganizerChecksControllerDecide,
  platformOrganizerChecksControllerReveal,
} from '@mela/api-client';
import type { OrganizerCheckDecision } from '@mela/contracts';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';

import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

const DIALOGS: Record<
  OrganizerCheckDecision,
  { title: string; body: string; confirm: string; done: string; tone: 'accent' | 'danger' }
> = {
  APPROVE: {
    title: 'Approve this check?',
    body: 'Mela can then pay this organiser out to the account named here. The owner is emailed.',
    confirm: 'Approve',
    done: 'Approved. The organiser can be paid',
    tone: 'accent',
  },
  REQUEST_CHANGES: {
    title: 'Ask for changes?',
    body: 'The owner is emailed what you write, and can fix it and send the check again.',
    confirm: 'Ask for changes',
    done: 'Sent back to the organiser',
    tone: 'accent',
  },
  REJECT: {
    title: 'Refuse this check?',
    body: 'A refused check is final: the owner can no longer change it, and nothing is paid out. Use Ask for changes for anything they can fix.',
    confirm: 'Refuse',
    done: 'Refused',
    tone: 'danger',
  },
};

export type OrganizerCheckActionsProps = { organizationId: string; isWaiting: boolean };

/** An admin's decision on a check waiting for review (decision 464). */
export function OrganizerCheckActions({ organizationId, isWaiting }: OrganizerCheckActionsProps) {
  const done = useDone();
  const [asking, setAsking] = useState<OrganizerCheckDecision | null>(null);
  const dialog = asking && DIALOGS[asking];

  if (!isWaiting) {
    return null;
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button
          onPress={() => {
            setAsking('APPROVE');
          }}
        >
          <CircleCheck aria-hidden />
          Approve
        </Button>
        {/* The two ways to say no, as one control beside the yes. Its own dialog carries the
            warning: a red button next to the accent one read as two primary actions. */}
        <ButtonGroup variant="secondary">
          <Button
            onPress={() => {
              setAsking('REQUEST_CHANGES');
            }}
          >
            <PencilToSquare aria-hidden />
            Ask for changes
          </Button>
          <Button
            onPress={() => {
              setAsking('REJECT');
            }}
          >
            <ButtonGroup.Separator />
            <CircleXmark aria-hidden />
            Refuse
          </Button>
        </ButtonGroup>
      </div>
      {asking && dialog && (
        <ReasonDialog
          body={dialog.body}
          confirm={dialog.confirm}
          isReasonOptional={asking === 'APPROVE'}
          reasonHint="The owner reads this in their email and on their Settings page."
          reasonLabel={asking === 'APPROVE' ? 'Note (optional)' : 'What should they do?'}
          title={dialog.title}
          tone={dialog.tone}
          onClose={() => {
            setAsking(null);
          }}
          onConfirm={async (note) => {
            const failure = await run(() =>
              platformOrganizerChecksControllerDecide({
                client: browserApi,
                path: { id: organizationId },
                body: { decision: asking, note },
              }),
            );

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

export type RevealAccountProps = { organizationId: string; last4: string };

/** Opens the account number on purpose, which the platform log records with who looked. */
export function RevealAccount({ organizationId, last4 }: RevealAccountProps) {
  const [number, setNumber] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function reveal() {
    const { data } = await platformOrganizerChecksControllerReveal({
      client: browserApi,
      path: { id: organizationId },
    });

    if (data) {
      setNumber(data.accountNumber);
    } else {
      setProblem('Only an admin can see the account number.');
    }
  }

  if (number) {
    return <span className="font-mono tabular-nums">{number}</span>;
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="tabular-nums">{last4 ? `••••${last4}` : '—'}</span>
      {last4 && (
        <Button
          size="sm"
          variant="tertiary"
          onPress={() => {
            void reveal();
          }}
        >
          <Eye aria-hidden />
          Show, and log it
        </Button>
      )}
      {problem && (
        <Paragraph className="text-danger" size="xs">
          {problem}
        </Paragraph>
      )}
    </span>
  );
}
