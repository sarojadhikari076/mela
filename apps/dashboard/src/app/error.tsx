'use client';

import { ErrorScreen, type ErrorBoundaryProps } from '@mela/ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { startTransition } from 'react';

/** Outside the shell, so this catches a failure in the sign-in pages or the shell itself. */
export default function ErrorPage({ error, reset }: ErrorBoundaryProps) {
  const t = useTranslations('errors.server');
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
