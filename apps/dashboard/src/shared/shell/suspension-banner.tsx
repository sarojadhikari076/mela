import { TriangleExclamation } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';

export type SuspensionBannerProps = { name: string; reason: string };

/** Across the top of every page while Mela has suspended the organisation (decision 272). */
export function SuspensionBanner({ name, reason }: SuspensionBannerProps) {
  const t = useTranslations('account.suspended');

  return (
    <div
      className="flex items-start gap-2 border-b border-separator bg-danger-soft px-4 py-2.5 text-sm text-danger-soft-foreground"
      role="status"
    >
      <TriangleExclamation aria-hidden className="mt-0.5 size-4 shrink-0" />
      {/* The banner owns the colour and the size; see `report-issue-form.tsx`. */}
      <Paragraph size="sm" className="text-inherit">
        <strong>{t('title', { name })}</strong> {t('body', { reason })}
      </Paragraph>
    </div>
  );
}
