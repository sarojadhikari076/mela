'use client';

import { ArrowDownToLine, Copy, ShieldCheck } from '@gravity-ui/icons';
import { Button, ButtonGroup, Paragraph, toast } from '@heroui/react';
import { Form, PendingButton, Problem, useFocusOnChange } from '@mela/ui';
import { useTranslations } from 'next-intl';
import QRCode from 'qrcode';
import { useState, type ReactNode } from 'react';

import { authClient } from '../../lib/browser/auth-client';
import { saveBlob } from '../../lib/browser/download';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { CodeInput } from '../../shared/forms/code-input';

/** Where setting up an authenticator app has got to. */
type SetUpStep =
  | { kind: 'idle' }
  | { kind: 'scan'; qr: string; secret: string; backupCodes: string[] }
  | { kind: 'codes'; backupCodes: string[] };

type Scan = Extract<SetUpStep, { kind: 'scan' }>;

/** An authenticator app's code. */
export const CODE_LENGTH = 6;

/** Groups of four, as authenticator apps expect a typed key. */
const spaced = (secret: string) => secret.match(/.{1,4}/g)?.join(' ') ?? secret;

export type BackupCodesProps = { codes: string[]; onDone: () => void };

export function BackupCodes({ codes, onDone }: BackupCodesProps) {
  const t = useTranslations('security.backup');
  const text = codes.join('\n');

  return (
    <div className="flex flex-col gap-4">
      <Paragraph size="sm">{t('intro')}</Paragraph>
      <ol className="grid grid-cols-2 gap-2 rounded-lg bg-default p-4 font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <ButtonGroup size="sm" variant="tertiary">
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

type ScanStepProps = { step: Scan; onVerified: () => void };

/** The app's QR code and key, then its first code, which turns two-step on and passes it. */
function ScanStep({ step, onVerified }: ScanStepProps) {
  const t = useTranslations('security.scan');
  const { runAuthCall } = useAuthCalls();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  async function verify(value = code) {
    if (value.length !== CODE_LENGTH || isVerifying) {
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
        <img alt={t('qrAlt')} className="size-44 shrink-0 rounded-lg bg-white p-2" src={step.qr} />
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
          isDisabled={code.length !== CODE_LENGTH}
          isPending={isVerifying}
          type="submit"
        >
          {t('submit')}
        </PendingButton>
      </Form>
    </div>
  );
}

export type SetUpTwoFactorProps = {
  /** Why it is asked for, above the button that starts it. */
  intro: ReactNode;
  /** Once the backup codes are saved: two-step is on, and this session has passed it. */
  onDone: () => void;
};

/**
 * Setting up an authenticator app (ADR 0015): a press makes its secret, which needs no password,
 * then the app's first code turns it on and passes this session, then the backup codes. Security
 * and the step-up sheet both set it up this way.
 */
export function SetUpTwoFactor({ intro, onDone }: SetUpTwoFactorProps) {
  const t = useTranslations('security.twoFactor');
  const { runAuthCallFor } = useAuthCalls();
  const [step, setStep] = useState<SetUpStep>({ kind: 'idle' });
  const [problem, setProblem] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const focusRef = useFocusOnChange<HTMLDivElement>(step.kind);

  async function start() {
    setProblem(null);
    setIsStarting(true);

    const result = await runAuthCallFor(() => authClient.twoFactor.enable({}));

    setIsStarting(false);

    if (!result.ok) {
      setProblem(result.message);
      return;
    }

    // Email codes are switched off on the API, so this is always an authenticator app.
    if (result.data.method !== 'totp') {
      setProblem(t('needsApp'));
      return;
    }

    const { totpURI, backupCodes } = result.data;

    setStep({
      kind: 'scan',
      qr: await QRCode.toDataURL(totpURI, { margin: 1, width: 352 }),
      secret: new URL(totpURI).searchParams.get('secret') ?? '',
      backupCodes,
    });
  }

  let body;

  if (step.kind === 'scan') {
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
    body = <BackupCodes codes={step.backupCodes} onDone={onDone} />;
  } else {
    body = (
      <div className="flex flex-col items-start gap-4">
        {problem && <Problem message={problem} />}
        {intro}
        <PendingButton icon={ShieldCheck} isPending={isStarting} onPress={() => void start()}>
          {t('setUp')}
        </PendingButton>
      </div>
    );
  }

  return (
    <div ref={focusRef} className="outline-none" tabIndex={-1}>
      {body}
    </div>
  );
}
