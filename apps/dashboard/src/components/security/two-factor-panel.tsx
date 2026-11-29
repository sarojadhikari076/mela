'use client';

import { Key, TrashBin } from '@gravity-ui/icons';
import { Button, Paragraph, toast } from '@heroui/react';
import { PendingButton, Problem, StatusChip, useFocusOnChange } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { authClient } from '../../lib/browser/auth-client';
import { useAuthCalls } from '../../lib/browser/use-auth-calls';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Panel } from '../../shared/panel';

import { BackupCodes, SetUpTwoFactor } from './two-factor-steps';

export type TwoFactorPanelProps = {
  isEnabled: boolean;
  /** A role this person holds needs it, so turning it off stops that work until it's back. */
  isRequired: boolean;
};

type ManageProps = { isRequired: boolean; onChanged: () => void };

/** With the app set up: new backup codes, or turning it off. Neither asks for a password. */
function ManageTwoFactor({ isRequired, onChanged }: ManageProps) {
  const t = useTranslations('security.twoFactor');
  const { runAuthCall, runAuthCallFor } = useAuthCalls();
  const [codes, setCodes] = useState<string[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [isMaking, setIsMaking] = useState(false);
  const [isTurningOff, setIsTurningOff] = useState(false);
  const focusRef = useFocusOnChange<HTMLDivElement>(codes === null);

  async function newCodes() {
    setProblem(null);
    setIsMaking(true);

    const result = await runAuthCallFor(() => authClient.twoFactor.generateBackupCodes({}));

    setIsMaking(false);

    if (!result.ok) {
      setProblem(result.message);
      return;
    }

    setCodes(result.data.backupCodes);
  }

  async function turnOff(): Promise<string | null> {
    const failure = await runAuthCall(() => authClient.twoFactor.disable({}));

    if (!failure) {
      toast.success(t('turnedOff'));
      onChanged();
    }

    return failure;
  }

  return (
    <div ref={focusRef} className="outline-none" tabIndex={-1}>
      {codes ? (
        <BackupCodes
          codes={codes}
          onDone={() => {
            setCodes(null);
          }}
        />
      ) : (
        <div className="flex flex-col items-start gap-4">
          {problem && <Problem message={problem} />}
          {isRequired && <Paragraph size="sm">{t('enabledRequired')}</Paragraph>}
          <div className="flex flex-wrap gap-2">
            <PendingButton
              icon={Key}
              isPending={isMaking}
              size="sm"
              variant="secondary"
              onPress={() => void newCodes()}
            >
              {t('newCodes')}
            </PendingButton>
            <Button
              size="sm"
              variant="danger-soft"
              onPress={() => {
                setIsTurningOff(true);
              }}
            >
              <TrashBin aria-hidden />
              {t('turnOff')}
            </Button>
          </div>
        </div>
      )}
      {isTurningOff && (
        <ConfirmDialog
          body={isRequired ? t('turnOffRequired') : t('turnOffBody')}
          confirm={t('turnOff')}
          title={t('turnOffTitle')}
          onClose={() => {
            setIsTurningOff(false);
          }}
          onConfirm={turnOff}
        />
      )}
    </div>
  );
}

/**
 * Two-step with an authenticator app (ADR 0015): asked once a sign-in before refunds, payouts and
 * team changes, of owners, admins and finance who signed in with a code. Anyone may set it up.
 */
export function TwoFactorPanel({ isEnabled, isRequired }: TwoFactorPanelProps) {
  const t = useTranslations('security.twoFactor');
  const router = useRouter();
  const refresh = () => {
    router.refresh();
  };

  return (
    <Panel
      action={
        <StatusChip tone={isEnabled ? 'live' : isRequired ? 'attention' : 'neutral'}>
          {isEnabled ? t('on') : isRequired ? t('needed') : t('off')}
        </StatusChip>
      }
      description={t('description')}
      title={t('title')}
    >
      {isEnabled ? (
        <ManageTwoFactor isRequired={isRequired} onChanged={refresh} />
      ) : (
        <SetUpTwoFactor
          intro={isRequired && <Paragraph size="sm">{t('introRequired')}</Paragraph>}
          onDone={refresh}
        />
      )}
    </Panel>
  );
}
