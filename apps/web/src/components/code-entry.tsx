'use client';

import {
  Button,
  InputOTP,
  Label,
  Paragraph,
  REGEXP_ONLY_DIGITS,
  REGEXP_ONLY_DIGITS_AND_CHARS,
} from '@heroui/react';
import { LOOKUP_CODE_LENGTH } from '@mela/contracts';
import { Announce } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';

/** How long before a buyer may ask for another code (spec 4.3). The API's caps still apply. */
const RESEND_AFTER_MS = 30_000;
const SLOTS = Array.from({ length: LOOKUP_CODE_LENGTH }, (_, index) => index);

export type CodeEntryProps = {
  label: string;
  /** A texted code is digits, which a phone's number pad types (decision 455). */
  isTexted: boolean;
  value: string;
  onChange: (code: string) => void;
  /** Every slot filled, which is when the code is sent: nobody has to find a button. */
  onComplete: (code: string) => void;
  error?: string | null;
  isDisabled?: boolean;
};

/**
 * Six slots for a code sent by email or text (decision 868): HeroUI's `InputOTP`, which takes a
 * paste or the phone's one-time-code suggestion whole. An email's code has letters, so it is
 * written in capitals as the email shows it.
 */
export function CodeEntry({
  label,
  isTexted,
  value,
  onChange,
  onComplete,
  error = null,
  isDisabled = false,
}: CodeEntryProps) {
  const errorId = useId();

  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <InputOTP
        aria-describedby={error ? errorId : undefined}
        aria-label={label}
        autoComplete="one-time-code"
        autoFocus
        inputMode={isTexted ? 'numeric' : 'text'}
        isDisabled={isDisabled}
        isInvalid={error !== null}
        maxLength={LOOKUP_CODE_LENGTH}
        pasteTransformer={(text) => text.replace(/[\s-]/g, '').toUpperCase()}
        pattern={isTexted ? REGEXP_ONLY_DIGITS : REGEXP_ONLY_DIGITS_AND_CHARS}
        textAlign="center"
        value={value}
        // Completion is judged here, not by `onComplete`: input-otp fires that only as the value
        // grows to full, so a new code pasted over a refused one would never be sent.
        onChange={(typed) => {
          const code = typed.toUpperCase();

          onChange(code);

          if (code.length === LOOKUP_CODE_LENGTH && code !== value) {
            onComplete(code);
          }
        }}
      >
        <InputOTP.Group className="font-mono">
          {SLOTS.map((index) => (
            <InputOTP.Slot key={index} index={index} />
          ))}
        </InputOTP.Group>
      </InputOTP>
      {error && (
        <Paragraph size="sm" className="text-danger-soft-foreground" id={errorId} role="alert">
          {error}
        </Paragraph>
      )}
    </div>
  );
}

export type ResendCodeProps = {
  /** Asks for another code, and says what went wrong, or null when one is on its way. */
  onResend: () => Promise<string | null>;
};

/**
 * Another code, after thirty seconds (spec 4.3): long enough for an email to arrive, so a buyer
 * who presses at once doesn't spend one of the address's few codes an hour (decision 803).
 */
export function ResendCode({ onResend }: ResendCodeProps) {
  const t = useTranslations('codes');
  const [sentAt, setSentAt] = useState(() => Date.now());
  const [now, setNow] = useState(sentAt);
  const [isSending, setIsSending] = useState(false);
  const [said, setSaid] = useState('');
  const [error, setError] = useState<string | null>(null);
  const seconds = Math.max(0, Math.ceil((sentAt + RESEND_AFTER_MS - now) / 1_000));

  useEffect(() => {
    if (seconds === 0) {
      return;
    }

    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1_000);

    return () => {
      clearInterval(timer);
    };
  }, [seconds]);

  async function resend() {
    setIsSending(true);
    setError(null);

    const problem = await onResend();

    setIsSending(false);

    if (problem === null) {
      const sent = Date.now();

      setSentAt(sent);
      setNow(sent);
      setSaid(t('resent'));
    } else {
      setError(problem);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        className="tabular-nums"
        isDisabled={seconds > 0}
        isPending={isSending}
        size="sm"
        variant="tertiary"
        onPress={() => void resend()}
      >
        {seconds > 0 ? t('resendIn', { seconds }) : t('resend')}
      </Button>
      {error && (
        <Paragraph size="sm" className="text-danger-soft-foreground" role="alert">
          {error}
        </Paragraph>
      )}
      <Announce message={said} />
    </div>
  );
}
