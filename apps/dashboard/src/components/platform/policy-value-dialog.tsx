'use client';

import { Description, FieldError, Input, Label, TextField } from '@heroui/react';
import { useState } from 'react';

import { ReasonDialog } from './reason-dialog';

export type PolicyValueDialogProps = {
  title: string;
  body: string;
  label: string;
  hint: string;
  initial: string;
  /** The value to send, or what is wrong with the text. */
  parse: (text: string) => { value: number | null } | { error: string };
  onSave: (value: number | null, reason: string) => Promise<string | null>;
  onClose: () => void;
};

/**
 * One number in an organisation's terms, such as its payout hold, changed with a reason like every
 * other staff action. An empty field means "follow the trust level" where `parse` allows it.
 */
export function PolicyValueDialog({
  title,
  body,
  label,
  hint,
  initial,
  parse,
  onSave,
  onClose,
}: PolicyValueDialogProps) {
  const [text, setText] = useState(initial);
  const parsed = parse(text);
  const error = 'error' in parsed ? parsed.error : null;

  return (
    <ReasonDialog
      body={body}
      confirm="Save"
      title={title}
      tone="accent"
      onClose={onClose}
      onConfirm={(reason) =>
        'error' in parsed ? Promise.resolve(parsed.error) : onSave(parsed.value, reason)
      }
    >
      <TextField
        fullWidth
        isInvalid={error !== null}
        validationBehavior="aria"
        value={text}
        onChange={setText}
      >
        <Label>{label}</Label>
        <Input inputMode="decimal" />
        {error ? <FieldError>{error}</FieldError> : <Description>{hint}</Description>}
      </TextField>
    </ReasonDialog>
  );
}
