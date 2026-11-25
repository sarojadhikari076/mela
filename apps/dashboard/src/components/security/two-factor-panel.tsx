'use client';

import { Key, ShieldCheck, TrashBin } from '@gravity-ui/icons';
import { Button, Paragraph, toast } from '@heroui/react';
import { StatusChip, useFocusOnChange } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import QRCode from 'qrcode';
import { useState } from 'react';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { Panel } from '../../shared/panel';

import { BackupCodes, PasswordStep, ScanStep, type Step } from './two-factor-steps';

export type TwoFactorPanelProps = {
  isEnabled: boolean;
  hasPassword: boolean;
  /** A role this person holds needs it, so turning it off locks them out of that organisation. */
  isRequired: boolean;
  /** Signs in by a code to this mobile, which already asks for the phone (decision 1123). */
  byMobile?: boolean;
};

export function TwoFactorPanel({
  isEnabled,
  hasPassword,
  isRequired,
  byMobile = false,
}: TwoFactorPanelProps) {
  const t = useTranslations('security.twoFactor');
  const { runAuthCall, runAuthCallFor } = useAuthCalls();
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
      return t('needsApp');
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
      toast.success(t('turnedOff'));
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
    <StatusChip tone={isEnabled ? 'live' : isRequired ? 'attention' : 'neutral'}>
      {isEnabled ? t('on') : isRequired ? t('needed') : t('off')}
    </StatusChip>
  );

  let body;

  if (!hasPassword && byMobile) {
    body = <Paragraph size="sm">{t('byMobile')}</Paragraph>;
  } else if (!hasPassword) {
    body = <Paragraph size="sm">{t('providerOnly')}</Paragraph>;
  } else if (step.kind === 'password') {
    body = (
      <PasswordStep
        danger={step.then === 'disable'}
        submitLabel={
          step.then === 'enable'
            ? t('continue')
            : step.then === 'disable'
              ? t('turnOff')
              : t('makeCodes')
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
          toast.success(t('turnedOn'));
          setStep({ kind: 'codes', backupCodes: step.backupCodes });
        }}
      />
    );
  } else if (step.kind === 'codes') {
    body = <BackupCodes codes={step.backupCodes} onDone={finished} />;
  } else if (isEnabled) {
    body = (
      <div className="flex flex-col items-start gap-4">
        {isRequired && <Paragraph size="sm">{t('enabledRequired')}</Paragraph>}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onPress={() => {
              setStep({ kind: 'password', then: 'codes' });
            }}
          >
            <Key aria-hidden />
            {t('newCodes')}
          </Button>
          <Button
            size="sm"
            variant="danger-soft"
            onPress={() => {
              setStep({ kind: 'password', then: 'disable' });
            }}
          >
            <TrashBin aria-hidden />
            {t('turnOff')}
          </Button>
        </div>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col items-start gap-4">
        {isRequired && <Paragraph size="sm">{t('introRequired')}</Paragraph>}
        <Button
          onPress={() => {
            setStep({ kind: 'password', then: 'enable' });
          }}
        >
          <ShieldCheck aria-hidden />
          {t('setUp')}
        </Button>
      </div>
    );
  }

  return (
    <Panel
      action={byMobile ? undefined : status}
      description={t('description')}
      headingRef={heading}
      title={t('title')}
    >
      {body}
    </Panel>
  );
}
