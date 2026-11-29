'use client';

import { ShieldCheck } from '@gravity-ui/icons';
import { Button, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { requestStepUp } from '../../lib/browser/step-up';

/**
 * Shown to an owner, admin or finance member who signed in with a code and has no authenticator
 * app yet (ADR 0015, decision 596). They can build and read without it, and are told here, before
 * they meet it as a refusal, that refunds, payouts and team changes wait for it. Setting it up
 * opens over the page they are on.
 */
export function TwoStepBanner() {
  const t = useTranslations('account.twoStep');

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-separator bg-warning-soft px-4 py-2 text-sm text-warning-soft-foreground"
      role="status"
    >
      <span className="flex min-w-0 grow basis-48 items-start gap-2">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
        {/* The banner owns the colour and the size; see `report-issue-form.tsx`. */}
        <Paragraph size="sm" className="text-inherit">
          {t('needed')}
        </Paragraph>
      </span>
      <Button
        className="shrink-0"
        size="sm"
        variant="tertiary"
        onPress={() => {
          requestStepUp('set-up');
        }}
      >
        {t('setUp')}
      </Button>
    </div>
  );
}
