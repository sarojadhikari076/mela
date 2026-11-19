'use client';

import { ArrowDownToLine, Copy, ShieldCheck } from '@gravity-ui/icons';
import { Button, ButtonGroup, Form, Paragraph, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { confirmPasswordSchema, type ConfirmPasswordInput } from '@mela/contracts';
import { FormTextField, Problem, PendingButton } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient } from '../../lib/browser/auth-client';
import { saveBlob } from '../../lib/browser/download';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { useResolver } from '../../lib/browser/use-resolver';
import { CodeInput } from '../../shared/forms/code-input';

export type Step =
  | { kind: 'idle' }
  /** What the password unlocks next. */
  | { kind: 'password'; then: 'enable' | 'disable' | 'codes' }
  | { kind: 'scan'; uri: string; qr: string; secret: string; backupCodes: string[] }
  | { kind: 'codes'; backupCodes: string[] };

const RESOLVER = zodResolver(confirmPasswordSchema);

/** Groups of four, as authenticator apps expect a typed key. */
const spaced = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

export type BackupCodesProps = { codes: string[]; onDone: () => void };

export function BackupCodes({ codes, onDone }: BackupCodesProps) {
  const t = useTranslations('security.backup');
  const text = codes.join('\n');

  return (
    <div className="flex flex-col gap-4">
      <Paragraph size="sm">{t('intro')}</Paragraph>
      <ol className="grid grid-cols-2 gap-2 rounded-xl bg-default p-4 font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <ButtonGroup size="sm" variant="secondary">
          <Button
            onPress={() => {
              void navigator.clipboard.writeText(text).then(() => toast.success(t('copied')));
            }}
          >
            <Copy aria-hidden />
            {t('copy')}
          </Button>
          <Button
            onPress={() => {
              saveBlob('mela-backup-codes.txt', new Blob([`${text}\n`], { type: 'text/plain' }));
            }}
          >
            <ButtonGroup.Separator />
            <ArrowDownToLine aria-hidden />
            {t('download')}
          </Button>
        </ButtonGroup>
        <Button className="ml-auto" size="sm" onPress={onDone}>
          <ShieldCheck aria-hidden />
          {t('saved')}
        </Button>
      </div>
    </div>
  );
}

export type PasswordStepProps = {
  submitLabel: string;
  danger?: boolean;
  onCancel: () => void;
  onSubmit: (password: string) => Promise<string | null>;
};

export function PasswordStep({ submitLabel, danger, onCancel, onSubmit }: PasswordStepProps) {
  const t = useTranslations('security');
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ConfirmPasswordInput>({
    resolver: useResolver(RESOLVER),
    defaultValues: { password: '' },
  });

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) =>
        void handleSubmit(async ({ password }) => {
          setError(await onSubmit(password));
        })(event)
      }
    >
      {error && <Problem message={error} />}
      <FormTextField
        autoComplete="current-password"
        control={control}
        description={t('twoFactor.passwordHint')}
        label={t('twoFactor.passwordLabel')}
        name="password"
        type="password"
      />
      <div className="flex gap-2">
        <Button
          isPending={formState.isSubmitting}
          type="submit"
          variant={danger ? 'danger' : 'primary'}
        >
          {({ isPending }) => (
            <>
              {isPending && <Spinner color="current" size="sm" />}
              {submitLabel}
            </>
          )}
        </Button>
        <Button variant="tertiary" onPress={onCancel}>
          {t('cancel')}
        </Button>
      </div>
    </Form>
  );
}

export type ScanStepProps = {
  step: Extract<Step, { kind: 'scan' }>;
  onVerified: () => void;
};

export function ScanStep({ step, onVerified }: ScanStepProps) {
  const t = useTranslations('security.scan');
  const { runAuthCall } = useAuthCalls();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  async function verify(value = code) {
    if (value.length !== 6) {
      return;
    }

    setIsVerifying(true);

    const failure = await runAuthCall(() => authClient.twoFactor.verifyTotp({ code: value }));

    setIsVerifying(false);

    if (failure) {
      setError(failure);
      setCode('');
      return;
    }

    onVerified();
  }

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm">
        <li>{t('step1')}</li>
        <li>{t('step2')}</li>
        <li>{t('step3')}</li>
      </ol>
      {/* The key moves under the code only when the two don't fit beside it (decision 905). */}
      <div className="flex flex-wrap items-start gap-4">
        {/* A light background, because scanners can't read a QR code on dark. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- a data URL, made in the browser */}
        <img alt={t('qrAlt')} className="size-44 shrink-0 rounded-xl bg-white p-2" src={step.qr} />
        <div className="flex min-w-0 grow basis-48 flex-col gap-1">
          <span className="text-sm text-muted">{t('key')}</span>
          <code className="font-mono text-sm break-all select-all">{spaced(step.secret)}</code>
        </div>
      </div>
      <Form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void verify();
        }}
      >
        <CodeInput
          error={error}
          isDisabled={isVerifying}
          label={t('codeLabel')}
          value={code}
          onChange={(value) => {
            setCode(value);
            // Emptying the field after a wrong code calls this too, and the message must stay.
            if (value) {
              setError(null);
            }
          }}
          onComplete={(value) => void verify(value)}
        />
        <PendingButton
          icon={ShieldCheck}
          className="self-start"
          isDisabled={code.length !== 6}
          isPending={isVerifying}
          type="submit"
        >
          {t('submit')}
        </PendingButton>
      </Form>
    </div>
  );
}
