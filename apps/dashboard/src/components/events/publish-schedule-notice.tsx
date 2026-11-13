'use client';

import { Clock, Xmark } from '@gravity-ui/icons';
import { Alert, Button, ButtonGroup, toast } from '@heroui/react';
import type { EventView } from '@mela/contracts';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useStaleProblem } from '../../lib/browser/use-stale-problem';

import { clearPublishSchedule } from './event-lifecycle';
import { SchedulePublishDialog } from './schedule-publish-dialog';

export type PublishScheduleNoticeProps = {
  organizationId: string;
  event: EventView;
  /** Formatted on the server, because browsers name timezones differently. */
  publishesAt: string | null;
  isReady: boolean;
};

export function PublishScheduleNotice({
  organizationId,
  event,
  publishesAt,
  isReady,
}: PublishScheduleNoticeProps) {
  const router = useRouter();
  const t = useTranslations('eventDetail.schedule');
  const sayFailure = useStaleProblem(useTranslations('eventActions')('conflict'));
  const [isScheduling, setIsScheduling] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  if (!publishesAt && !event.publishFailedAt) {
    return null;
  }

  async function clear(doneMessage: string) {
    setIsClearing(true);

    const failure = await clearPublishSchedule(organizationId, event);

    setIsClearing(false);

    if (failure) {
      // The schedule hangs off the event's version, so a stale page is told to reload.
      toast.danger(sayFailure(failure));
      return;
    }

    toast.success(doneMessage);
    router.refresh();
  }

  const canChangeTime = Boolean(publishesAt) && isReady;
  const description = publishesAt
    ? t(isReady ? 'scheduledBody' : 'scheduledBodyNotReady', { when: publishesAt })
    : t('failedBody');

  return (
    <>
      <Alert status={publishesAt ? 'accent' : 'danger'}>
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>{publishesAt ? t('scheduledTitle') : t('failedTitle')}</Alert.Title>
          <Alert.Description>{description}</Alert.Description>
        </Alert.Content>
        <ButtonGroup className="shrink-0" size="sm" variant="secondary">
          {canChangeTime && (
            <Button
              onPress={() => {
                setIsScheduling(true);
              }}
            >
              <Clock aria-hidden />
              {t('changeTime')}
            </Button>
          )}
          <Button
            isPending={isClearing}
            onPress={() => {
              void clear(publishesAt ? t('scheduleCancelled') : t('noticeDismissed'));
            }}
          >
            {canChangeTime && <ButtonGroup.Separator />}
            <Xmark aria-hidden />
            {publishesAt ? t('cancelSchedule') : t('dismiss')}
          </Button>
        </ButtonGroup>
      </Alert>
      {isScheduling && (
        <SchedulePublishDialog
          event={event}
          organizationId={organizationId}
          onClose={() => {
            setIsScheduling(false);
          }}
        />
      )}
    </>
  );
}
