'use client';

import { ArrowRightToSquare, Key } from '@gravity-ui/icons';
import { Button, Checkbox, Form, Label, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { backupCodeSchema, type BackupCodeInput } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { CodeInput } from '../../shared/forms/code-input';
import { FormError } from '../../shared/forms/form-error';
import { TextLink } from '../../shared/text-link';

const TIMED_OUT = 'Your sign-in timed out. Sign in again.';

export type TwoFactorChallengeProps = { next: Route };

/** The second step of signing in. Better Auth holds the half-finished sign-in in a cookie. */
export function TwoFactorChallenge({ next }: TwoFactorChallengeProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'app' | 'backup'>('app');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [trustDevice, setTrustDevice] = useState(false);
  const backup = useForm<BackupCodeInput>({
    resolver: zodResolver(backupCodeSchema),
    defaultValues: { code: '' },
    mode: 'onTouched',
  });

  async function finish(call: () => Promise<{ error: { code?: string; status: number } | null }>) {
    setError(null);
    setIsVerifying(true);

    const failure = await runAuthCall(call);

    if (failure) {
      setError(failure);
      setIsVerifying(false);
      setCode('');
      return;
    }

    router.replace(next);
    router.refresh();
  }

  function verifyApp(value = code) {
    if (value.length === 6) {
      void finish(() => authClient.twoFactor.verifyTotp({ code: value, trustDevice }));
    }
  }

  const trust = (
    <Checkbox isSelected={trustDevice} onChange={setTrustDevice}>
      <Checkbox.Content>
        <Checkbox.Control>
          <Checkbox.Indicator />
        </Checkbox.Control>
        <Label>Don’t ask again on this device for 30 days</Label>
      </Checkbox.Content>
    </Checkbox>
  );

  const timedOut = error === TIMED_OUT;

  if (mode === 'backup') {
    return (
      <Form
        className="flex flex-col gap-4"
        validationBehavior="aria"
        onSubmit={(event) =>
          void backup.handleSubmit(({ code: value }) =>
            finish(() => authClient.twoFactor.verifyBackupCode({ code: value, trustDevice })),
          )(event)
        }
      >
        {error && <FormError message={error} />}
        <FormTextField
          autoComplete="one-time-code"
          control={backup.control}
          description="Each one works once. You saved them when you set this up."
          label="Backup code"
          name="code"
        />
        {trust}
        <Button fullWidth isPending={isVerifying} type="submit">
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <Key aria-hidden />}
              Use backup code
            </>
          )}
        </Button>
        <Button
          variant="ghost"
          onPress={() => {
            setMode('app');
          }}
        >
          Use the code from my app
        </Button>
      </Form>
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
      {timedOut ? (
        <FormError message={error} />
      ) : (
        <CodeInput
          error={error}
          isDisabled={isVerifying}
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
      )}
      {timedOut ? (
        <TextLink href="/sign-in">Sign in again</TextLink>
      ) : (
        <>
          {trust}
          <Button fullWidth isDisabled={code.length !== 6} isPending={isVerifying} type="submit">
            {({ isPending }) => (
              <>
                {isPending ? (
                  <Spinner color="current" size="sm" />
                ) : (
                  <ArrowRightToSquare aria-hidden />
                )}
                Verify and sign in
              </>
            )}
          </Button>
          <Button
            variant="ghost"
            onPress={() => {
              setMode('backup');
            }}
          >
            Lost your phone? Use a backup code
          </Button>
        </>
      )}
    </Form>
  );
}
