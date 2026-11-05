'use client';

import {
  ArrowRotateLeft,
  CircleXmark,
  Clock,
  Copy,
  Ellipsis,
  Pencil,
  Rocket,
  Ticket,
  TrashBin,
} from '@gravity-ui/icons';
import {
  Button,
  buttonVariants,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  Label,
  toast,
} from '@heroui/react';
import type { EventAction, EventReadiness, EventView } from '@ticketpulse/contracts';
import type { Route } from 'next';
import NextLink from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';

import { DuplicateEventDialog } from './duplicate-event-dialog';
import { EventActionDialog } from './event-action-dialog';
import { runEventAction } from './event-lifecycle';
import { SchedulePublishDialog } from './schedule-publish-dialog';

type MenuAction = Exclude<EventAction, 'PUBLISH'>;

const MENU_LABELS: Record<MenuAction, string> = {
  UNPUBLISH: 'Move back to draft',
  ARCHIVE: 'Archive event',
  CANCEL: 'Cancel event',
};

const MENU_ICONS: Record<MenuAction, typeof Copy> = {
  UNPUBLISH: ArrowRotateLeft,
  ARCHIVE: TrashBin,
  CANCEL: CircleXmark,
};

const DONE_MESSAGES: Record<EventAction, string> = {
  PUBLISH: 'Your event is live',
  UNPUBLISH: 'Moved back to draft',
  ARCHIVE: 'Event archived',
  CANCEL: 'Event cancelled',
};

const DUPLICATE = 'DUPLICATE';
const SCHEDULE = 'SCHEDULE';

const MENU_ORDER: readonly MenuAction[] = ['UNPUBLISH', 'ARCHIVE', 'CANCEL'];

export type EventHeaderActionsProps = {
  organizationId: string;
  event: EventView;
  canEdit: boolean;
  readiness: EventReadiness;
};

export function EventHeaderActions({
  organizationId,
  event,
  canEdit,
  readiness,
}: EventHeaderActionsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPublishing, setIsPublishing] = useState(false);
  const [confirming, setConfirming] = useState<MenuAction | null>(null);
  const [isDuplicating, setIsDuplicating] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const { actions, isReady } = readiness;
  const canPublish = canEdit && actions.includes('PUBLISH');
  const menuActions = canEdit ? MENU_ORDER.filter((action) => actions.includes(action)) : [];
  const isEditable = event.status === 'DRAFT' || event.status === 'PUBLISHED';
  const scheduleLabel = event.publishAt ? 'Change publish time' : 'Schedule publish';

  function finish(action: EventAction) {
    setConfirming(null);
    toast.success(DONE_MESSAGES[action]);
    router.refresh();
  }

  async function publish() {
    setIsPublishing(true);

    const failure = await runEventAction(organizationId, event, 'PUBLISH');

    setIsPublishing(false);

    if (failure) {
      toast.danger(failure);
      return;
    }

    finish('PUBLISH');
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canEdit && isEditable && !pathname.endsWith('/settings') && (
        <NextLink
          className={buttonVariants({ variant: 'secondary' })}
          href={`/events/${event.slug}/settings` as Route}
        >
          <Pencil aria-hidden />
          Edit event
        </NextLink>
      )}
      <NextLink
        // Tabs reach the tickets on a phone, so a draft's header keeps to one row there.
        className={`${buttonVariants({ variant: canPublish ? 'secondary' : 'primary' })} ${canPublish ? 'max-sm:hidden' : ''}`}
        href={`/events/${event.slug}/tickets` as Route}
      >
        <Ticket aria-hidden />
        Manage tickets
      </NextLink>
      {canPublish && (
        <Button
          isDisabled={!isReady}
          isPending={isPublishing}
          onPress={() => {
            void publish();
          }}
        >
          <Rocket aria-hidden />
          {event.publishAt ? 'Publish now' : 'Publish'}
        </Button>
      )}
      {canEdit && (
        <DropdownRoot>
          <Button isIconOnly aria-label="More event actions" variant="secondary">
            <Ellipsis aria-hidden />
          </Button>
          <DropdownPopover>
            <DropdownMenu
              aria-label="More event actions"
              onAction={(key) => {
                if (key === DUPLICATE) {
                  setIsDuplicating(true);
                } else if (key === SCHEDULE) {
                  setIsScheduling(true);
                } else {
                  setConfirming(key as MenuAction);
                }
              }}
            >
              <>
                {canPublish && isReady && (
                  <DropdownItem id={SCHEDULE} textValue={scheduleLabel}>
                    <Clock aria-hidden />
                    <Label>{scheduleLabel}</Label>
                  </DropdownItem>
                )}
              </>
              <DropdownItem id={DUPLICATE} textValue="Duplicate event">
                <Copy aria-hidden />
                <Label>Duplicate event</Label>
              </DropdownItem>
              <>
                {menuActions.map((action) => {
                  const Icon = MENU_ICONS[action];

                  return (
                    <DropdownItem
                      key={action}
                      id={action}
                      textValue={MENU_LABELS[action]}
                      variant={action === 'CANCEL' ? 'danger' : 'default'}
                    >
                      <Icon aria-hidden />
                      <Label>{MENU_LABELS[action]}</Label>
                    </DropdownItem>
                  );
                })}
              </>
            </DropdownMenu>
          </DropdownPopover>
        </DropdownRoot>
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
