import { Spinner } from '@heroui/react';
import { useTranslations } from 'next-intl';

export default function Loading() {
  const t = useTranslations('common');

  return (
    <main className="flex min-h-dvh items-center justify-center" id="main">
      <Spinner aria-label={t('loading')} />
    </main>
  );
}
