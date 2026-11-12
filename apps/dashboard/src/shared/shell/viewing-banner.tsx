'use client';

import { Eye } from '@gravity-ui/icons';
import { Button, Paragraph, toast } from '@heroui/react';
import { attempt, platformViewControllerEnd } from '@mela/api-client';
import { formatTime, HOME_TIME_ZONE, LANGUAGE_LOCALES } from '@mela/i18n';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { useProblem } from '../../lib/browser/use-problem';

export type ViewingBannerProps = { organizationId: string; name: string; expiresAt: string };

/**
 * Across the top of every page while Mela staff view an organisation (decision 499), so they can
 * never mistake it for their own, with the way back to the console.
 */
export function ViewingBanner({ organizationId, name, expiresAt }: ViewingBannerProps) {
  const t = useTranslations('viewing');
  const language = useLocale();
  const router = useRouter();
  const sayProblem = useProblem();
  const [isLeaving, setIsLeaving] = useState(false);

  async function exit() {
    setIsLeaving(true);

    const result = await attempt(() => platformViewControllerEnd({ client: browserApi }));

    if (!result.ok) {
      setIsLeaving(false);
      toast.danger(sayProblem(result));
      return;
    }

    toast.success(t('exited', { name }));
    router.push(`/platform/organizations/${organizationId}` as Route);
    router.refresh();
  }

  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-separator bg-warning-soft px-4 py-2.5 text-sm text-warning-soft-foreground"
      role="status"
    >
      <Eye aria-hidden className="size-4 shrink-0" />
      <Paragraph size="sm" className="min-w-0 flex-1 text-inherit">
        <strong>{t('title', { name })}</strong>{' '}
        {t('body', {
          time: formatTime(expiresAt, {
            timeZone: HOME_TIME_ZONE,
            locale: LANGUAGE_LOCALES[language === 'ne' ? 'ne' : 'en'],
          }),
        })}
      </Paragraph>
      <Button isPending={isLeaving} size="sm" variant="secondary" onPress={() => void exit()}>
        {t('exit')}
      </Button>
    </div>
  );
}
