'use client';

import { Button, buttonVariants } from '@heroui/react';
import { StatusScreen, type ErrorBoundaryProps } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { startTransition, useEffect } from 'react';

import { Link, useRouter } from '../../i18n/navigation';

export default function ErrorPage({ error, reset }: ErrorBoundaryProps) {
  const router = useRouter();
  const t = useTranslations('site.error');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen
      actions={
        <>
          <Button
            onPress={() => {
              startTransition(() => {
                router.refresh();
                reset();
              });
            }}
          >
            {t('retry')}
          </Button>
          <Link className={buttonVariants({ variant: 'secondary' })} href="/">
            {t('home')}
          </Link>
        </>
      }
      code="500"
      isFullPage={false}
      title={t('title')}
    >
      {t('body')}
    </StatusScreen>
  );
}
