'use client';

import { Eye, Rocket } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import type { Route } from 'next';
import { useTranslations } from 'next-intl';

import type { EventSubject } from '../../lib/event-subject';
import { ButtonLink } from '../../shared/button-link';
import { RowMenu } from '../../shared/row-menu';

import {
  askEventAction,
  eventMenuSections,
  useEventMenuGroups,
  useRunEventMenuKey,
  type EventMenuKey,
} from './event-actions';
import { EventShareAction } from './event-share-action';

export type EventHeaderActionsProps = { subject: EventSubject };

/**
 * The overview header's actions: at most one primary and one secondary, Publish and Preview on a
 * draft and Share once live, and the rest in the `⋯` menu. Every dialog they open is drawn once
 * in the shell, for the sidebar's event menu too (decision 891).
 */
export function EventHeaderActions({ subject }: EventHeaderActionsProps) {
  const t = useTranslations('eventActions');
  const run = useRunEventMenuKey();
  const groups = useEventMenuGroups(subject, 'header');
  const { event, readiness, canEdit, publicUrl } = subject;
  const canPublish = canEdit && readiness.actions.includes('PUBLISH');

  return (
    <div className="flex shrink-0 items-center justify-end gap-2">
      <EventShareAction event={event} publicUrl={publicUrl} />
      {/* A role that can't edit has no menu, so the preview is a link of its own. */}
      {!canEdit && event.status === 'PUBLISHED' && (
        <ButtonLink href={`/events/${event.slug}/preview` as Route} variant="secondary">
          <Eye aria-hidden />
          {t('preview')}
        </ButtonLink>
      )}
      {canPublish && (
        <Button
          isDisabled={!readiness.isReady}
          onPress={() => {
            askEventAction('PUBLISH');
          }}
        >
          <Rocket aria-hidden />
          {event.publishAt ? t('publishNow') : t('publish')}
        </Button>
      )}
      {canEdit && groups.length > 0 && (
        <RowMenu
          label={t('moreActions')}
          variant="secondary"
          onAction={(key) => {
            run(subject, key as EventMenuKey);
          }}
        >
          {eventMenuSections({ groups })}
        </RowMenu>
      )}
    </div>
  );
}
