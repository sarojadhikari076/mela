'use client';

import { Clock, Xmark } from '@gravity-ui/icons';
import { Alert, Button, toast } from '@heroui/react';
import type { EventView } from '@ticketpulse/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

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
      toast.danger(failure);
      return;
    }

    toast.success(doneMessage);
    router.refresh();
  }

  const description = publishesAt
    ? `It goes live by itself on ${publishesAt}.${isReady ? '' : ' It won’t publish unless the checklist below is finished by then.'}`
    : 'Something on the checklist wasn’t finished when the time came, so it’s still a draft. Finish it, then publish or choose a new time.';

  return (
    <>
      <Alert status={publishesAt ? 'accent' : 'danger'}>
        <Alert.Indicator />
        <Alert.Content>
          <Alert.Title>
            {publishesAt ? 'This event is scheduled' : 'This event didn’t publish as scheduled'}
          </Alert.Title>
          <Alert.Description>{description}</Alert.Description>
        </Alert.Content>
        <div className="flex shrink-0 gap-2">
          {publishesAt && isReady && (
            <Button
              size="sm"
              variant="secondary"
              onPress={() => {
                setIsScheduling(true);
              }}
            >
              <Clock aria-hidden />
              Change time
            </Button>
          )}
          <Button
            isPending={isClearing}
            size="sm"
            variant="secondary"
            onPress={() => {
              void clear(publishesAt ? 'Schedule cancelled' : 'Notice dismissed');
            }}
          >
            <Xmark aria-hidden />
            {publishesAt ? 'Cancel schedule' : 'Dismiss'}
          </Button>
        </div>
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
