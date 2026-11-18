'use client';

import { ArrowShapeTurnUpRight, Eye } from '@gravity-ui/icons';
import { Button, buttonVariants, toast } from '@heroui/react';
import type { EventView } from '@mela/contracts';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { AppLink } from '../../shared/app-link';

export type EventShareActionProps = { event: EventView; publicUrl: string };

/**
 * The header's one secondary action: Preview while a draft, Share once it is live. On a phone it
 * keeps its icon and its word stays as the accessible name.
 */
export function EventShareAction({ event, publicUrl }: EventShareActionProps) {
  const t = useTranslations('eventActions');

  if (event.status === 'PUBLISHED') {
    return (
      <Button
        variant="secondary"
        onPress={() => {
          if (typeof navigator.share === 'function' && navigator.maxTouchPoints > 0) {
            void navigator.share({ title: event.name, url: publicUrl }).catch(() => undefined);
            return;
          }

          void navigator.clipboard.writeText(publicUrl).then(
            () => toast.success(t('linkCopied')),
            () => toast.danger(t('copyFailed')),
          );
        }}
      >
        <ArrowShapeTurnUpRight aria-hidden />
        <span className="max-sm:sr-only">{t('share')}</span>
      </Button>
    );
  }

  if (event.status !== 'DRAFT') {
    return null;
  }

  return (
    <AppLink
      className={buttonVariants({ variant: 'secondary' })}
      href={`/events/${event.slug}/preview` as Route}
    >
      <Eye aria-hidden />
      <span className="max-sm:sr-only">{t('preview')}</span>
    </AppLink>
  );
}
