'use client';

import { Description, FieldError, Label, Paragraph, TextArea, TextField } from '@heroui/react';
import { ConfirmSheet, Problem } from '@mela/ui';
import { useState, type ReactNode } from 'react';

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
  /** A field the change itself needs, shown above the reason. */
  children?: ReactNode;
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
  children,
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
    <ConfirmSheet
      cancel="Cancel"
      confirm={confirm}
      isPending={isBusy}
      status={tone}
      title={title}
      onClose={onClose}
      onConfirm={() => {
        void run();
      }}
    >
      <Paragraph size="sm">{body}</Paragraph>
      {children}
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
      {problem && <Problem message={problem} />}
    </ConfirmSheet>
  );
}
