'use client';

import { ArrowShapeTurnUpRight, Eye } from '@gravity-ui/icons';
import { Button, buttonVariants } from '@heroui/react';
import type { EventView } from '@mela/contracts';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import { AppLink } from '../../shared/app-link';

import { useShareEvent } from './event-actions';

export type EventShareActionProps = { event: EventView; publicUrl: string };

/**
 * The header's one secondary action: Preview while a draft, Share once it is live. On a phone it
 * keeps its icon and its word stays as the accessible name.
 */
export function EventShareAction({ event, publicUrl }: EventShareActionProps) {
  const t = useTranslations('eventActions');
  const share = useShareEvent();

  if (event.status === 'PUBLISHED') {
    return (
      <Button
        variant="secondary"
        onPress={() => {
          share({ event, publicUrl });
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
