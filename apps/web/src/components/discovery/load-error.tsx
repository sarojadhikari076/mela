'use client';

import { CircleExclamation } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { EmptyState } from '@mela/ui';
import { useTranslations } from 'next-intl';
import { startTransition } from 'react';

import { useRouter } from '../../i18n/navigation';

/**
 * A listing the API couldn't give, said as such (PERF-1). It is never cached, so trying again asks
 * the API afresh rather than serving the failure back.
 */
export type LoadErrorProps = { title?: string; body?: string };

export function LoadError({ title, body }: LoadErrorProps) {
  const t = useTranslations('discovery');
  const router = useRouter();

  return (
    <EmptyState
      action={
        <Button
          variant="secondary"
          onPress={() => {
            startTransition(() => {
              router.refresh();
            });
          }}
        >
          {t('tryAgain')}
        </Button>
      }
      icon={CircleExclamation}
      size="lg"
      title={title ?? t('loadError')}
    >
      {body}
    </EmptyState>
  );
}
