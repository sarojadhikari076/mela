'use client';

import { ArrowDownToLine, Copy, Key, ShieldCheck, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Form, Paragraph, Spinner, toast } from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import { confirmPasswordSchema, type ConfirmPasswordInput } from '@ticketpulse/contracts';
import { FormTextField } from '@ticketpulse/ui';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { authClient, runAuthCall, runAuthCallFor } from '../../lib/browser/auth-client';
import { saveBlob } from '../../lib/browser/download';
import { CodeInput } from '../../shared/forms/code-input';
import { FormError } from '../../shared/forms/form-error';
import { Panel } from '../../shared/panel';

type Step =
  | { kind: 'idle' }
  /** What the password unlocks next. */
  | { kind: 'password'; then: 'enable' | 'disable' | 'codes' }
  | { kind: 'scan'; uri: string; qr: string; secret: string; backupCodes: string[] }
  | { kind: 'codes'; backupCodes: string[] };

/** Groups of four, as authenticator apps expect a typed key. */
const spaced = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

export type BackupCodesProps = { codes: string[]; onDone: () => void };

function BackupCodes({ codes, onDone }: BackupCodesProps) {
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
            saveBlob(
              'ticketpulse-backup-codes.txt',
              new Blob([`${text}\n`], { type: 'text/plain' }),
            );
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

function PasswordStep({ submitLabel, danger, onCancel, onSubmit }: PasswordStepProps) {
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
      {error && <FormError message={error} />}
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

function ScanStep({ step, onVerified }: ScanStepProps) {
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
        <li>Enter the 6 digits it shows for TicketPulse.</li>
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

export type TwoFactorPanelProps = {
  isEnabled: boolean;
  hasPassword: boolean;
  /** A role this person holds needs it, so turning it off locks them out of that organisation. */
  isRequired: boolean;
};

export function TwoFactorPanel({ isEnabled, hasPassword, isRequired }: TwoFactorPanelProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const cancel = () => {
    setStep({ kind: 'idle' });
  };

  async function start(password: string): Promise<string | null> {
    const result = await runAuthCallFor(() => authClient.twoFactor.enable({ password }));

    if (!result.ok) {
      return result.message;
    }

    // Email codes are switched off on the API, so this is always an authenticator app.
    if (result.data.method !== 'totp') {
      return 'Two-step verification needs an authenticator app.';
    }

    const { totpURI, backupCodes } = result.data;

    setStep({
      kind: 'scan',
      uri: totpURI,
      qr: await QRCode.toDataURL(totpURI, { margin: 1, width: 352 }),
      secret: new URL(totpURI).searchParams.get('secret') ?? '',
      backupCodes,
    });

    return null;
  }

  async function turnOff(password: string): Promise<string | null> {
    const failure = await runAuthCall(() => authClient.twoFactor.disable({ password }));

    if (!failure) {
      toast.success('Two-step verification is off');
      cancel();
      router.refresh();
    }

    return failure;
  }

  async function newCodes(password: string): Promise<string | null> {
    const result = await runAuthCallFor(() =>
      authClient.twoFactor.generateBackupCodes({ password }),
    );

    if (!result.ok) {
      return result.message;
    }

    setStep({ kind: 'codes', backupCodes: result.data.backupCodes });

    return null;
  }

  const finished = () => {
    cancel();
    router.refresh();
  };

  const status = (
    <Chip
      color={isEnabled ? 'success' : isRequired ? 'warning' : 'default'}
      size="sm"
      variant="soft"
    >
      {isEnabled ? 'On' : isRequired ? 'Needed' : 'Off'}
    </Chip>
  );

  let body;

  if (!hasPassword) {
    body = (
      <Paragraph size="sm">
        You sign in with Google or Apple, so they check it’s you. Turn on 2-step verification in
        that account to protect it.
      </Paragraph>
    );
  } else if (step.kind === 'password') {
    body = (
      <PasswordStep
        danger={step.then === 'disable'}
        submitLabel={
          step.then === 'enable'
            ? 'Continue'
            : step.then === 'disable'
              ? 'Turn off'
              : 'Make new codes'
        }
        onCancel={cancel}
        onSubmit={step.then === 'enable' ? start : step.then === 'disable' ? turnOff : newCodes}
      />
    );
  } else if (step.kind === 'scan') {
    body = (
      <ScanStep
        step={step}
        onVerified={() => {
          toast.success('Two-step verification is on');
          setStep({ kind: 'codes', backupCodes: step.backupCodes });
        }}
      />
    );
  } else if (step.kind === 'codes') {
    body = <BackupCodes codes={step.backupCodes} onDone={finished} />;
  } else if (isEnabled) {
    body = (
      <div className="flex flex-col items-start gap-4">
        <Paragraph size="sm">
          Signing in with your password also asks for a code from your authenticator app.
        </Paragraph>
        {isRequired && (
          <Paragraph size="sm">
            Your role needs it. If you turn it off, you’ll be asked to set it up again before you
            can carry on.
          </Paragraph>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setStep({ kind: 'password', then: 'codes' });
            }}
          >
            <Key aria-hidden />
            New backup codes
          </Button>
          <Button
            size="sm"
            variant="danger-soft"
            onPress={() => {
              setStep({ kind: 'password', then: 'disable' });
            }}
          >
            <TrashBin aria-hidden />
            Turn off
          </Button>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col items-start gap-4">
        <Paragraph size="sm">
          {isRequired
            ? 'Owners, admins and finance can move money and change the team, so TicketPulse asks for a code from an app on your phone as well as your password.'
            : 'Ask for a code from an app on your phone as well as your password, so a stolen password isn’t enough.'}
        </Paragraph>
        <Button
          onPress={() => {
            setStep({ kind: 'password', then: 'enable' });
          }}
        >
          <ShieldCheck aria-hidden />
          Set up
        </Button>
      </div>
    );
  }

  return (
    <Panel
      action={status}
      description="A code from your phone when you sign in with a password."
      title="Two-step verification"
    >
      {body}
    </Panel>
  );
}
