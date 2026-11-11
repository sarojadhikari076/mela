'use client';

import { ErrorScreen, type ErrorBoundaryProps } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import { useTranslations } from 'use-intl';

/** At a gate, in the dark, with a queue waiting: say what to do and nothing else. */
export default function ErrorPage({ error, reset }: ErrorBoundaryProps) {
  const t = useTranslations('error');
  const router = useRouter();

  return (
    <ErrorScreen
      error={error}
      retry={t('retry')}
      title={t('title')}
      onRetry={() => {
        startTransition(() => {
          router.refresh();
          reset();
        });
      }}
    >
      {t('body')}
    </ErrorScreen>
  );
}
