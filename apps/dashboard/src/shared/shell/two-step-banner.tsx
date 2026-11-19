import { ShieldCheck } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { AppLink } from '../app-link';

/**
 * Shown to an owner, admin or finance member who has a password and no second step (decision
 * 596). They can build and read without it, and are told here, before they meet it as a refusal,
 * that refunds, payouts and team changes wait for it.
 */
export function TwoStepBanner() {
  const t = useTranslations('account.twoStep');

  return (
    <div
      className="flex items-start gap-2 border-b border-separator bg-warning-soft px-4 py-2.5 text-sm text-warning-soft-foreground"
      role="status"
    >
      <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
      {/* The banner owns the colour and the size; see `report-issue-form.tsx`. */}
      <Paragraph size="sm" className="text-inherit">
        {t('needed')}{' '}
        <AppLink className="font-medium underline underline-offset-2" href="/account/security">
          {t('setUp')}
        </AppLink>
      </Paragraph>
    </div>
  );
}
