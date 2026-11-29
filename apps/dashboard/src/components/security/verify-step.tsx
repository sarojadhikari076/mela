'use client';

import { ArrowRight, Key } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { backupCodeSchema, type BackupCodeInput } from '@mela/contracts';
import { Form, FormTextField, PendingButton, Problem } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useResolver } from '../../lib/browser/use-resolver';
import { CodeInput } from '../../shared/forms/code-input';

import { CODE_LENGTH } from './two-factor-steps';

const RESOLVER = zodResolver(backupCodeSchema);

type Check = (call: () => Promise<{ error: { code?: string; status: number } | null }>) => void;

type BackupCodeFormProps = {
  error: string | null;
  isVerifying: boolean;
  check: Check;
  onUseApp: () => void;
};

/** One of the codes saved when the app was set up, for someone without their phone. */
function BackupCodeForm({ error, isVerifying, check, onUseApp }: BackupCodeFormProps) {
  const t = useTranslations('security.verify');
  const { control, handleSubmit } = useForm<BackupCodeInput>({
    resolver: useResolver(RESOLVER),
    defaultValues: { code: '' },
    mode: 'onTouched',
  });

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) =>
        void handleSubmit(({ code }) => {
          check(() => authClient.twoFactor.verifyBackupCode({ code }));
        })(event)
      }
    >
      {error && <Problem message={error} />}
      <FormTextField
        autoComplete="one-time-code"
        control={control}
        description={t('backupHint')}
        label={t('backupCode')}
        name="code"
      />
      <PendingButton fullWidth icon={Key} isPending={isVerifying} type="submit">
        {t('useBackup')}
      </PendingButton>
      <Button variant="tertiary" onPress={onUseApp}>
        {t('useApp')}
      </Button>
    </Form>
  );
}

export type VerifyStepProps = {
  /** This session has passed two-step: the API stamps it on the right code. */
  onVerified: () => void;
};

/**
 * The authenticator app's code, or a backup code, for a session signed in by a code before its
 * protected work (ADR 0015). Better Auth checks it, with its own attempts limit and lockout.
 */
export function VerifyStep({ onVerified }: VerifyStepProps) {
  const t = useTranslations('security.verify');
  const { runAuthCall } = useAuthCalls();
  const [mode, setMode] = useState<'app' | 'backup'>('app');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  async function run(call: Parameters<Check>[0]) {
    setError(null);
    setIsVerifying(true);

    const failure = await runAuthCall(call);

    setIsVerifying(false);

    if (failure) {
      setError(failure);
      setCode('');
      return;
    }

    onVerified();
  }

  function verifyApp(value = code) {
    if (value.length === CODE_LENGTH && !isVerifying) {
      void run(() => authClient.twoFactor.verifyTotp({ code: value }));
    }
  }

  if (mode === 'backup') {
    return (
      <BackupCodeForm
        check={(call) => void run(call)}
        error={error}
        isVerifying={isVerifying}
        onUseApp={() => {
          setError(null);
          setMode('app');
        }}
      />
    );
  }

  return (
    <Form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        verifyApp();
      }}
    >
      <CodeInput
        error={error}
        isDisabled={isVerifying}
        label={t('appCode')}
        value={code}
        onChange={(value) => {
          setCode(value);
          // Emptying the field after a wrong code calls this too, and the message must stay.
          if (value) {
            setError(null);
          }
        }}
        onComplete={verifyApp}
      />
      <PendingButton
        fullWidth
        icon={ArrowRight}
        isDisabled={code.length !== CODE_LENGTH}
        isPending={isVerifying}
        type="submit"
      >
        {t('submit')}
      </PendingButton>
      <Button
        variant="tertiary"
        onPress={() => {
          setError(null);
          setMode('backup');
        }}
      >
        {t('lostPhone')}
      </Button>
    </Form>
  );
}
