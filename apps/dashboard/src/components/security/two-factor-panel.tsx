'use client';

import { Key, ShieldCheck, TrashBin } from '@gravity-ui/icons';
import { Button, Chip, Paragraph, toast } from '@heroui/react';
import { useFocusOnChange } from '@mela/ui';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { useState } from 'react';

import { authClient, runAuthCall, runAuthCallFor } from '../../lib/browser/auth-client';
import { Panel } from '../../shared/panel';

import { BackupCodes, PasswordStep, ScanStep, type Step } from './two-factor-steps';

export type TwoFactorPanelProps = {
  isEnabled: boolean;
  hasPassword: boolean;
  /** A role this person holds needs it, so turning it off locks them out of that organisation. */
  isRequired: boolean;
};

export function TwoFactorPanel({ isEnabled, hasPassword, isRequired }: TwoFactorPanelProps) {
  const router = useRouter();
  const [step, setStep] = useState<Step>({ kind: 'idle' });
  const heading = useFocusOnChange(step.kind);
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
            ? 'Owners, admins and finance can move money and change the team, so Mela asks for a code from an app on your phone as well as your password.'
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
      headingRef={heading}
      title="Two-step verification"
    >
      {body}
    </Panel>
  );
}
