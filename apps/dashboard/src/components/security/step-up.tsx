'use client';

import { Paragraph, toast } from '@heroui/react';
import { FormSheet } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { onStepUpRequest } from '../../lib/browser/step-up';
import type { StepUpKind } from '../../lib/step-up-kind';

import { SetUpTwoFactor } from './two-factor-steps';
import { VerifyStep } from './verify-step';

export type StepUpProps = {
  kind: StepUpKind;
  /** This session has passed two-step, so the protected work it was stopped at can go ahead. */
  onPassed: () => void;
};

/**
 * The one step-up screen (ADR 0015): the authenticator app's code for this session, or, for an
 * account with none, setting it up, which passes the session too. In a sheet over the page that
 * was refused, and as the console's own page.
 */
export function StepUp({ kind, onPassed }: StepUpProps) {
  const t = useTranslations('security.stepUp');

  if (kind === 'set-up') {
    return (
      <SetUpTwoFactor intro={<Paragraph size="sm">{t('setUpLead')}</Paragraph>} onDone={onPassed} />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Paragraph size="sm">{t('verifyLead')}</Paragraph>
      <VerifyStep onVerified={onPassed} />
    </div>
  );
}

/**
 * Opens the step-up sheet over whatever page a refund, a payout account or a team change was
 * refused on for want of two-step, and leaves them there once it is passed, to press again.
 */
export function StepUpHost() {
  const t = useTranslations('security.stepUp');
  const router = useRouter();
  const [kind, setKind] = useState<StepUpKind | null>(null);

  useEffect(() => onStepUpRequest(setKind), []);

  if (kind === null) {
    return null;
  }

  return (
    <FormSheet
      title={kind === 'set-up' ? t('setUpTitle') : t('verifyTitle')}
      onClose={() => {
        setKind(null);
      }}
    >
      <StepUp
        kind={kind}
        onPassed={() => {
          setKind(null);
          toast.success(t('passed'));
          // The banner and anything else that read the session before.
          router.refresh();
        }}
      />
    </FormSheet>
  );
}
