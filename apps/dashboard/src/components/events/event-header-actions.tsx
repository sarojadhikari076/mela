'use client';

import {
  Archive,
  ArrowRotateLeft,
  ArrowUpRightFromSquare,
  CircleXmark,
  Clock,
  Copy,
  Eye,
  Rocket,
} from '@gravity-ui/icons';
import { Button, DropdownItem, Label, toast } from '@heroui/react';
import type { EventAction, EventReadiness, EventView } from '@mela/contracts';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useProblem } from '../../lib/browser/use-problem';
import { ButtonLink } from '../../shared/button-link';
import { RowMenu } from '../../shared/row-menu';

import { DuplicateEventDialog } from './duplicate-event-dialog';
import { EventActionDialog } from './event-action-dialog';
import { runEventAction } from './event-lifecycle';
import { EventShareAction } from './event-share-action';
import { PublishConfirm, PublishedSheet } from './publish-sheets';
import { SchedulePublishDialog } from './schedule-publish-dialog';

type MenuAction = Exclude<EventAction, 'PUBLISH'>;

const MENU_ICONS: Record<MenuAction, typeof Copy> = {
  UNPUBLISH: ArrowRotateLeft,
  ARCHIVE: Archive,
  CANCEL: CircleXmark,
};

const DUPLICATE = 'DUPLICATE';
const SCHEDULE = 'SCHEDULE';
const PREVIEW = 'PREVIEW';
const VIEW_PAGE = 'VIEW_PAGE';

const MENU_ORDER: readonly MenuAction[] = ['UNPUBLISH', 'ARCHIVE', 'CANCEL'];

export type EventHeaderActionsProps = {
  organizationId: string;
  event: EventView;
  canEdit: boolean;
  readiness: EventReadiness;
  /** The event's page on the storefront. */
  publicUrl: string;
};

export function EventHeaderActions({
  organizationId,
  event,
  canEdit,
  readiness,
  publicUrl,
}: EventHeaderActionsProps) {
  const router = useRouter();
  const t = useTranslations('eventActions');
  const sayProblem = useProblem();
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishStep, setPublishStep] = useState<'confirm' | 'done' | null>(null);
  const [confirming, setConfirming] = useState<MenuAction | null>(null);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const { actions, isReady } = readiness;
  const canPublish = canEdit && actions.includes('PUBLISH');
  const menuActions = canEdit ? MENU_ORDER.filter((action) => actions.includes(action)) : [];
  const isLive = event.status === 'PUBLISHED';
  const scheduleLabel = event.publishAt ? t('changePublishTime') : t('schedulePublish');

  function finish(action: EventAction) {
    setConfirming(null);
    toast.success(t(`done.${action}`));
    router.refresh();
  }

  async function publish() {
    setIsPublishing(true);

    const failure = await runEventAction(organizationId, event, 'PUBLISH');

    setIsPublishing(false);

    if (failure) {
      setPublishStep(null);
      toast.danger(sayProblem(failure));
      return;
    }

    setPublishStep('done');
    router.refresh();
  }

  return (
    <div className="flex shrink-0 items-center justify-end gap-2">
      <EventShareAction event={event} publicUrl={publicUrl} />
      {/* A role that can't edit has no menu, so the preview is a link of its own. */}
      {!canEdit && isLive && (
        <ButtonLink href={`/events/${event.slug}/preview` as Route} variant="secondary">
          <Eye aria-hidden />
          {t('preview')}
        </ButtonLink>
      )}
      {canPublish && (
        <Button
          isDisabled={!isReady}
          isPending={isPublishing}
          onPress={() => {
            setPublishStep('confirm');
          }}
        >
          <Rocket aria-hidden />
          {event.publishAt ? t('publishNow') : t('publish')}
        </Button>
      )}
      {canEdit && (
        <RowMenu
          label={t('moreActions')}
          variant="secondary"
          onAction={(key) => {
            if (key === PREVIEW) {
              router.push(`/events/${event.slug}/preview` as Route);
            } else if (key === VIEW_PAGE) {
              window.open(publicUrl, '_blank', 'noopener,noreferrer');
            } else if (key === DUPLICATE) {
              setIsDuplicating(true);
            } else if (key === SCHEDULE) {
              setIsScheduling(true);
            } else {
              setConfirming(key as MenuAction);
            }
          }}
        >
          <>
            {isLive && (
              <DropdownItem id={PREVIEW} textValue={t('preview')}>
                <Eye aria-hidden />
                <Label>{t('preview')}</Label>
              </DropdownItem>
            )}
            {isLive && (
              <DropdownItem id={VIEW_PAGE} textValue={t('viewPage')}>
                <ArrowUpRightFromSquare aria-hidden />
                <Label>{t('viewPage')}</Label>
              </DropdownItem>
            )}
          </>
          <>
            {canPublish && isReady && (
              <DropdownItem id={SCHEDULE} textValue={scheduleLabel}>
                <Clock aria-hidden />
                <Label>{scheduleLabel}</Label>
              </DropdownItem>
            )}
          </>
          <DropdownItem id={DUPLICATE} textValue={t('duplicateEvent')}>
            <Copy aria-hidden />
            <Label>{t('duplicateEvent')}</Label>
          </DropdownItem>
          <>
            {menuActions.map((action) => {
              const Icon = MENU_ICONS[action];

              return (
                <DropdownItem
                  key={action}
                  id={action}
                  textValue={t(`menu.${action}`)}
                  variant={action === 'CANCEL' ? 'danger' : 'default'}
                >
                  <Icon aria-hidden />
                  <Label>{t(`menu.${action}`)}</Label>
                </DropdownItem>
              );
            })}
          </>
        </RowMenu>
      )}
      {publishStep === 'confirm' && (
        <PublishConfirm
          event={event}
          isPending={isPublishing}
          publicUrl={publicUrl}
          onClose={() => {
            setPublishStep(null);
          }}
          onConfirm={() => {
            void publish();
          }}
        />
      )}
      {publishStep === 'done' && (
        <PublishedSheet
          event={event}
          publicUrl={publicUrl}
          onClose={() => {
            setPublishStep(null);
          }}
        />
      )}
      {isScheduling && (
        <SchedulePublishDialog
          event={event}
          organizationId={organizationId}
          onClose={() => {
            setIsScheduling(false);
          }}
        />
      )}
      {isDuplicating && (
        <DuplicateEventDialog
          event={event}
          organizationId={organizationId}
          onClose={() => {
            setIsDuplicating(false);
          }}
        />
      )}
      {confirming && (
        <EventActionDialog
          action={confirming}
          event={event}
          organizationId={organizationId}
          onClose={() => {
            setConfirming(null);
          }}
          onDone={() => {
            finish(confirming);
          }}
        />
      )}
    </div>
  );
}
