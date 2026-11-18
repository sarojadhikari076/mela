'use client';

import { Button, Paragraph } from '@heroui/react';
import { useTranslations } from 'next-intl';

type PageAddressLineProps = { host: string; slug: string; onChange: () => void };

/** The page address as it will read, under the name it follows, with a way to change it. */
export function PageAddressLine({ host, slug, onChange }: PageAddressLineProps) {
  const t = useTranslations('organisation');

  return (
    <Paragraph className="flex min-w-0 items-center gap-1 text-xs text-muted">
      <span className="truncate">
        {host}/o/{slug || '…'}
      </span>
      <span aria-hidden>·</span>
      <Button
        aria-label={t('changeAddressLabel')}
        className="h-auto min-w-0 shrink-0 px-0 text-xs"
        size="sm"
        variant="ghost"
        onPress={onChange}
      >
        {t('changeAddress')}
      </Button>
    </Paragraph>
  );
}
