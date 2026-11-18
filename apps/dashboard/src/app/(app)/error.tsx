'use client';

import { House } from '@gravity-ui/icons';
import type { ErrorBoundaryProps } from '@mela/ui';
import { useTranslations } from 'next-intl';

import { ShellError } from '../../shared/shell/error-screen';

/** Inside the shell, so the sidebar stays and a broken page never strands anyone. */
export default function AppError(props: ErrorBoundaryProps) {
  const t = useTranslations('errors.server');

  return (
    <ShellError
      {...props}
      body={t('body')}
      home={{ href: '/', label: t('home'), icon: House }}
      reference={(id) => t('reference', { id })}
      retry={t('retry')}
      title={t('title')}
    />
  );
}
