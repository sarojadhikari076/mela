'use client';

import { CircleCheck, Envelope } from '@gravity-ui/icons';
import { Button, Form, Paragraph } from '@heroui/react';
import { authFailureMessage, type AuthFailure } from '@mela/contracts';
import { PendingButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { CodeInput } from '../../shared/forms/code-input';

/** As long as the API's own limit allows three a minute, with room to read the email. */
const RESEND_WAIT_SECONDS = 30;
const CODE_LENGTH = 6;

export type ConfirmEmailStepProps = {
  email: string;
  /** Signs in once the address is confirmed: confirming proves the address, not the password. */
  onConfirmed: () => Promise<string | null>;
  onChangeEmail?: () => void;
};

/** Counts down to when another code may be asked for. */
function useCountdown(): [number, () => void] {
  const [left, setLeft] = useState(RESEND_WAIT_SECONDS);

  useEffect(() => {
    if (left <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setLeft((seconds) => seconds - 1);
    }, 1000);

    return () => {
      clearTimeout(timer);
    };
  }, [left]);

  return [
    left,
    () => {
      setLeft(RESEND_WAIT_SECONDS);
    },
  ];
}

/**
 * The 6-digit code that confirms a new account's address, on the same screen as the form that
 * asked for it (decision 761). It sends itself on the sixth digit.
 */
export function ConfirmEmailStep({ email, onConfirmed, onChangeEmail }: ConfirmEmailStepProps) {
  const t = useTranslations('auth.confirmEmail');
  const { messages } = useAuthCalls();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [secondsLeft, restartCountdown] = useCountdown();

  const failed = (failure: AuthFailure | null) => {
    setError(failure ? authFailureMessage(failure, messages) : messages.unreachable);
    setCode('');
    setIsPending(false);
  };

  async function resend(): Promise<boolean> {
    setNotice(null);

    try {
      const { error: failure } = await authClient.emailOtp.sendVerificationOtp({
        email,
        type: 'email-verification',
      });

      if (failure) {
        failed(failure);
        return false;
      }

      restartCountdown();

      return true;
    } catch {
      failed(null);
      return false;
    }
  }

  async function verify(value: string) {
    if (value.length !== CODE_LENGTH || isPending) {
      return;
    }

    setError(null);
    setNotice(null);
    setIsPending(true);

    try {
      const { error: failure } = await authClient.emailOtp.verifyEmail({ email, otp: value });

      if (failure) {
        // An expired code is replaced at once, so the next try can work.
        if (failure.code === 'OTP_EXPIRED') {
          await resend();
        }

        failed(failure);
        return;
      }
    } catch {
      failed(null);
      return;
    }

    const problem = await onConfirmed();

    if (problem) {
      setError(problem);
      setIsPending(false);
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => {
        event.preventDefault();
        void verify(code);
      }}
    >
      <CodeInput
        error={error}
        isDisabled={isPending}
        label={t('code')}
        value={code}
        onChange={setCode}
        onComplete={(value) => void verify(value)}
      />
      {notice && (
        <Paragraph size="sm" className="flex items-center gap-1.5 text-muted" role="status">
          <CircleCheck aria-hidden className="size-4 text-success" />
          {notice}
        </Paragraph>
      )}
      <PendingButton fullWidth icon={Envelope} isPending={isPending} type="submit">
        {t('verify')}
      </PendingButton>
      <CodeActions
        isPending={isPending}
        secondsLeft={secondsLeft}
        onChangeEmail={onChangeEmail}
        onResend={() => {
          void resend().then((sent) => {
            if (sent) {
              setNotice(t('resent'));
            }
          });
        }}
      />
    </Form>
  );
}

type CodeActionsProps = {
  isPending: boolean;
  secondsLeft: number;
  onResend: () => void;
  onChangeEmail?: () => void;
};

/** Another code once the wait is over, or back to the form to fix the address. */
function CodeActions({ isPending, secondsLeft, onResend, onChangeEmail }: CodeActionsProps) {
  const t = useTranslations('auth.confirmEmail');

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Button
        isDisabled={secondsLeft > 0 || isPending}
        size="sm"
        variant="tertiary"
        onPress={onResend}
      >
        {secondsLeft > 0 ? t('resendIn', { seconds: secondsLeft }) : t('resend')}
      </Button>
      {onChangeEmail && (
        <Button isDisabled={isPending} size="sm" variant="tertiary" onPress={onChangeEmail}>
          {t('changeEmail')}
        </Button>
      )}
    </div>
  );
}
