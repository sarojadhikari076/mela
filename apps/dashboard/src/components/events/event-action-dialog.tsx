'use client';

import {
  AlertDialogBackdrop,
  AlertDialogBody,
  AlertDialogContainer,
  AlertDialogDialog,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogHeading,
  AlertDialogIcon,
  Button,
  Input,
  Label,
  Paragraph,
  TextField,
} from '@heroui/react';
import type { EventAction, EventView } from '@ticketpulse/contracts';
import { useState } from 'react';

import { FormError } from '../../shared/forms/form-error';

import { runEventAction } from './event-lifecycle';

type ConfirmedAction = Exclude<EventAction, 'PUBLISH'>;

const COPY: Record<
  ConfirmedAction,
  { title: string; body: string; confirm: string; status: 'warning' | 'danger' }
> = {
  UNPUBLISH: {
    title: 'Move back to draft?',
    body: 'Buyers can’t see this event or buy tickets until you publish it again.',
    confirm: 'Move to draft',
    status: 'warning',
  },
  ARCHIVE: {
    title: 'Archive this event?',
    body: 'It leaves your events list and can’t be changed or published again. You can still find it with the Archived filter.',
    confirm: 'Archive event',
    status: 'warning',
  },
  CANCEL: {
    title: 'Cancel this event?',
    body: 'Sales stop straight away, and this can’t be undone. No money moves yet. Everyone who has bought a ticket is owed a refund, which you send from the event’s page next.',
    confirm: 'Cancel event',
    status: 'danger',
  },
};

export type EventActionDialogProps = {
  organizationId: string;
  event: EventView;
  action: ConfirmedAction;
  onClose: () => void;
  onDone: () => void;
};

export function EventActionDialog({
  organizationId,
  event,
  action,
  onClose,
  onDone,
}: EventActionDialogProps) {
  const { title, body, confirm, status } = COPY[action];
  const [typedName, setTypedName] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Doc 04: typing is only for the destructive case, so nobody learns to skim past it.
  const needsName = action === 'CANCEL';

  async function run() {
    setIsBusy(true);
    setProblem(null);

    const failure = await runEventAction(organizationId, event, action);

    setIsBusy(false);

    if (failure) {
      setProblem(failure);
      return;
    }

    onDone();
  }

  return (
    <AlertDialogBackdrop
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          onClose();
        }
      }}
    >
      <AlertDialogContainer>
        <AlertDialogDialog aria-label={title}>
          <AlertDialogHeader>
            <AlertDialogIcon status={status} />
            <AlertDialogHeading>{title}</AlertDialogHeading>
          </AlertDialogHeader>
          <AlertDialogBody className="flex flex-col gap-3">
            <Paragraph size="sm">{body}</Paragraph>
            {needsName && (
              <TextField fullWidth value={typedName} onChange={setTypedName}>
                <Label>Type {event.name} to confirm</Label>
                <Input />
              </TextField>
            )}
            {problem && <FormError message={problem} />}
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button slot="close" variant="tertiary">
              Keep event
            </Button>
            <Button
              isDisabled={needsName && typedName.trim() !== event.name}
              isPending={isBusy}
              variant={status === 'danger' ? 'danger' : 'primary'}
              onPress={() => {
                void run();
              }}
            >
              {confirm}
            </Button>
          </AlertDialogFooter>
        </AlertDialogDialog>
      </AlertDialogContainer>
    </AlertDialogBackdrop>
  );
}
