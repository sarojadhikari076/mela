'use client';

import { ArrowDownToLine, Copy, ShieldCheck } from '@gravity-ui/icons';
import { Button, Form, Paragraph, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { confirmPasswordSchema, type ConfirmPasswordInput } from '@mela/contracts';
import { FormTextField, Problem } from '@mela/ui';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient, runAuthCall } from '../../lib/browser/auth-client';
import { saveBlob } from '../../lib/browser/download';
import { CodeInput } from '../../shared/forms/code-input';

export type Step =
  | { kind: 'idle' }
  /** What the password unlocks next. */
  | { kind: 'password'; then: 'enable' | 'disable' | 'codes' }
  | { kind: 'scan'; uri: string; qr: string; secret: string; backupCodes: string[] }
  | { kind: 'codes'; backupCodes: string[] };

/** Groups of four, as authenticator apps expect a typed key. */
const spaced = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

export type BackupCodesProps = { codes: string[]; onDone: () => void };

export function BackupCodes({ codes, onDone }: BackupCodesProps) {
  const text = codes.join('\n');

  return (
    <div className="flex flex-col gap-4">
      <Paragraph size="sm">
        Keep these somewhere safe, away from your phone, such as a password manager. Each one signs
        you in once if you lose your phone. They won’t be shown again.
      </Paragraph>
      <ol className="grid grid-cols-2 gap-2 rounded-xl bg-default p-4 font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onPress={() => {
            void navigator.clipboard.writeText(text).then(() => toast.success('Codes copied'));
          }}
        >
          <Copy aria-hidden />
          Copy
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onPress={() => {
            saveBlob('mela-backup-codes.txt', new Blob([`${text}\n`], { type: 'text/plain' }));
          }}
        >
          <ArrowDownToLine aria-hidden />
          Download
        </Button>
        <Button className="ml-auto" size="sm" onPress={onDone}>
          <ShieldCheck aria-hidden />
          I’ve saved them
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
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<ConfirmPasswordInput>({
    resolver: zodResolver(confirmPasswordSchema),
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
        description="So nobody at an unlocked computer can change this."
        label="Your password"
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
        <Button variant="ghost" onPress={onCancel}>
          Cancel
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
        <li>
          Open an authenticator app, such as Google Authenticator, Microsoft Authenticator,
          1Password or Authy.
        </li>
        <li>Scan this code, or type the key under it.</li>
        <li>Enter the 6 digits it shows for Mela.</li>
      </ol>
      <div className="flex flex-col items-start gap-4 sm:flex-row">
        {/* A light background, because scanners can't read a QR code on dark. */}
        {/* eslint-disable-next-line @next/next/no-img-element -- a data URL, made in the browser */}
        <img
          alt="QR code for your authenticator app"
          className="size-44 shrink-0 rounded-xl bg-white p-2"
          src={step.qr}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-sm text-muted">Key, if you can’t scan</span>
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
        <Button
          className="self-start"
          isDisabled={code.length !== 6}
          isPending={isVerifying}
          type="submit"
        >
          {({ isPending }) => (
            <>
              {isPending ? <Spinner color="current" size="sm" /> : <ShieldCheck aria-hidden />}
              Turn on
            </>
          )}
        </Button>
      </Form>
    </div>
  );
}
