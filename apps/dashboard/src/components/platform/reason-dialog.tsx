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
  Description,
  FieldError,
  Label,
  Paragraph,
  TextArea,
  TextField,
} from '@heroui/react';
import { useState } from 'react';

import { FormError } from '../../shared/forms/form-error';

const REASON_MIN_LENGTH = 10;

export type ReasonDialogProps = {
  title: string;
  body: string;
  confirm: string;
  reasonLabel?: string;
  reasonHint?: string;
  /** Approving needs no reason. Everything that takes something away does. */
  isReasonOptional?: boolean;
  tone?: 'danger' | 'accent';
  onConfirm: (reason: string) => Promise<string | null>;
  onClose: () => void;
};

/**
 * Asks why before a serious staff action, because the reason goes in the platform log and, for a
 * suspension or takedown, in front of the organiser. `onConfirm` resolves to what went wrong, or
 * null when it worked.
 */
export function ReasonDialog({
  title,
  body,
  confirm,
  reasonLabel = 'Why?',
  reasonHint,
  isReasonOptional = false,
  tone = 'danger',
  onConfirm,
  onClose,
}: ReasonDialogProps) {
  const [reason, setReason] = useState('');
  const [isTouched, setIsTouched] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const trimmed = reason.trim();
  const isTooShort = !isReasonOptional && trimmed.length < REASON_MIN_LENGTH;

  async function run() {
    setIsTouched(true);

    if (isTooShort) {
      return;
    }

    setIsBusy(true);

    const failure = await onConfirm(trimmed);

    setIsBusy(false);
    setProblem(failure);

    if (!failure) {
      onClose();
    }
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
            <AlertDialogIcon status={tone === 'danger' ? 'danger' : 'accent'} />
            <AlertDialogHeading>{title}</AlertDialogHeading>
          </AlertDialogHeader>
          <AlertDialogBody className="flex flex-col gap-4">
            <Paragraph size="sm">{body}</Paragraph>
            <TextField
              fullWidth
              isInvalid={isTouched && isTooShort}
              isRequired={!isReasonOptional}
              validationBehavior="aria"
              value={reason}
              onBlur={() => {
                setIsTouched(true);
              }}
              onChange={setReason}
            >
              <Label>{reasonLabel}</Label>
              <TextArea rows={3} />
              {reasonHint && !(isTouched && isTooShort) && <Description>{reasonHint}</Description>}
              <FieldError>Say why, in at least {REASON_MIN_LENGTH} characters</FieldError>
            </TextField>
            {problem && <FormError message={problem} />}
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button slot="close" variant="tertiary">
              Cancel
            </Button>
            <Button
              isPending={isBusy}
              variant={tone === 'danger' ? 'danger' : 'primary'}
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
