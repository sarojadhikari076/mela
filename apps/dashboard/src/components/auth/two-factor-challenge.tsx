'use client';

import { ArrowRightToSquare, Key } from '@gravity-ui/icons';
import { Button, Checkbox, Form, Label, Spinner } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { backupCodeSchema, type BackupCodeInput } from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useResolver } from '../../lib/browser/use-resolver';
import { CodeInput } from '../../shared/forms/code-input';
import { TextLink } from '../../shared/text-link';

const RESOLVER = zodResolver(backupCodeSchema);

export type TwoFactorChallengeProps = {
  next: Route;
  /** The second step for an account being added beside another (decision 615). */
  adding?: boolean;
};

/** The second step of signing in. Better Auth holds the half-finished sign-in in a cookie. */
export function TwoFactorChallenge({ next, adding = false }: TwoFactorChallengeProps) {
  const t = useTranslations('auth.verify');
  const { messages, runAuthCall } = useAuthCalls();
  const router = useRouter();
  const [mode, setMode] = useState<'app' | 'backup'>('app');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [trustDevice, setTrustDevice] = useState(false);
  const backup = useForm<BackupCodeInput>({
    resolver: useResolver(RESOLVER),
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

    if (adding) {
      // Everything drawn so far, and every cached answer, was the other account's.
      window.location.assign(next);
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
        <Label>{t('trust')}</Label>
      </Checkbox.Content>
    </Checkbox>
  );

  // Compared with the same words the call gave, so it holds in either language.
  const timedOut = error === messages.byCode.INVALID_TWO_FACTOR_COOKIE;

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
        {error && <Problem message={error} />}
        <FormTextField
          autoComplete="one-time-code"
          control={backup.control}
          description={t('backupHint')}
          label={t('backupCode')}
          name="code"
        />
        {trust}
        <PendingButton icon={Key} fullWidth isPending={isVerifying} type="submit">
          {t('useBackup')}
        </PendingButton>
        <Button
          variant="tertiary"
          onPress={() => {
            setMode('app');
          }}
        >
          {t('useApp')}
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
        <Problem message={error} />
      ) : (
        <CodeInput
          error={error}
          label={t('appCode')}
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
        <TextLink href="/sign-in">{t('signInAgain')}</TextLink>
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
                {t('submit')}
              </>
            )}
          </Button>
          <Button
            variant="tertiary"
            onPress={() => {
              setMode('backup');
            }}
          >
            {t('lostPhone')}
          </Button>
        </>
      )}
    </Form>
  );
}
