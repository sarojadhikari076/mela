'use client';

import { InputOTP, Label, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';

const DIGITS_ONLY = '^\\d+$';

export type CodeInputProps = {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  error?: string | null;
  isDisabled?: boolean;
  label?: string;
};

/** Six digits from an authenticator app. Pasting `123 456` works, as apps often show it. */
export function CodeInput({
  value,
  onChange,
  onComplete,
  error,
  isDisabled,
  label,
}: CodeInputProps) {
  const t = useTranslations('form');

  return (
    <div className="flex flex-col gap-2">
      <Label id="code-label">{label ?? t('authenticatorCode')}</Label>
      <InputOTP
        autoFocus
        aria-describedby={error ? 'code-error' : undefined}
        aria-labelledby="code-label"
        isDisabled={isDisabled}
        isInvalid={Boolean(error)}
        maxLength={6}
        name="code"
        pasteTransformer={(text) => text.replace(/\D/g, '')}
        pattern={DIGITS_ONLY}
        value={value}
        onChange={onChange}
        onComplete={onComplete}
      >
        <InputOTP.Group>
          <InputOTP.Slot index={0} />
          <InputOTP.Slot index={1} />
          <InputOTP.Slot index={2} />
        </InputOTP.Group>
        <InputOTP.Separator />
        <InputOTP.Group>
          <InputOTP.Slot index={3} />
          <InputOTP.Slot index={4} />
          <InputOTP.Slot index={5} />
        </InputOTP.Group>
      </InputOTP>
      {/* Not FieldError, which only shows inside a form field. */}
      {error && (
        <Paragraph size="sm" className="text-danger" id="code-error" role="alert">
          {error}
        </Paragraph>
      )}
    </div>
  );
}
