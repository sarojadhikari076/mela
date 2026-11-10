'use client';

import {
  ArrowUturnCcwLeft,
  CircleCheck,
  CircleXmark,
  Ellipsis,
  Eye,
  StopFill,
} from '@gravity-ui/icons';
import {
  Button,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownRoot,
  DropdownSection,
  Label,
  toast,
} from '@heroui/react';
import {
  platformEventsControllerDecide,
  platformEventsControllerRestore,
  platformEventsControllerTakeDown,
} from '@mela/api-client';
import type { PlatformEvent } from '@mela/contracts';
import { useState } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import { ConfirmDialog } from '../../shared/confirm-dialog';

import { ReasonDialog } from './reason-dialog';
import { run, useDone } from './use-staff-action';

type EventDialog = 'reject' | 'take-down' | 'restore' | null;

export type EventActionDialogProps = {
  event: PlatformEvent;
  dialog: EventDialog;
  onClose: () => void;
};

function EventActionDialog({ event, dialog, onClose }: EventActionDialogProps) {
  const done = useDone();
  const path = { id: event.id };

  return (
    <>
      {dialog === 'reject' && (
        <ReasonDialog
          body="Its link keeps working and it stays on sale. It just won’t appear in Mela’s own listings."
          confirm="Don’t list"
          reasonHint="For the log, such as “Duplicate of another listing”."
          title={`Don’t list ${event.name}?`}
          tone="accent"
          onClose={onClose}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformEventsControllerDecide({
                client: browserApi,
                path,
                body: { decision: 'REJECTED', reason },
              }),
            );

            if (!failure) {
              done(`${event.name} won’t be listed`);
            }

            return failure;
          }}
        />
      )}
      {dialog === 'take-down' && (
        <ReasonDialog
          body="Its page goes, and nobody can buy. Tickets already sold still scan at the door. The organiser sees your reason."
          confirm="Take down"
          reasonHint="Such as “Reported as a counterfeit listing”."
          title={`Take down ${event.name}?`}
          onClose={onClose}
          onConfirm={async (reason) => {
            const failure = await run(() =>
              platformEventsControllerTakeDown({ client: browserApi, path, body: { reason } }),
            );

            if (!failure) {
              done(`${event.name} is taken down`);
            }

            return failure;
          }}
        />
      )}
      {dialog === 'restore' && (
        <ConfirmDialog
          body="Its page comes back, and it goes on sale again if it’s still published."
          cancel="Not now"
          confirm="Restore"
          status="accent"
          title={`Restore ${event.name}?`}
          onClose={onClose}
          onConfirm={async () => {
            const failure = await run(() =>
              platformEventsControllerRestore({ client: browserApi, path }),
            );

            if (!failure) {
              done(`${event.name} is restored`);
            }

            return failure;
          }}
        />
      )}
    </>
  );
}

export type EventActionsProps = {
  event: PlatformEvent;
  canAct: boolean;
  /** The storefront's address, which only the server knows. */
  webUrl: string;
};

/** Listing decisions and takedowns, from a row's "⋯" menu. Support can only open the page. */
export function EventActions({ event, canAct, webUrl }: EventActionsProps) {
  const done = useDone();
  const [dialog, setDialog] = useState<EventDialog>(null);
  const path = { id: event.id };
  const close = () => {
    setDialog(null);
  };

  async function approve() {
    const failure = await run(() =>
      platformEventsControllerDecide({
        client: browserApi,
        path,
        body: { decision: 'APPROVED' },
      }),
    );

    if (failure) {
      toast.danger(failure);
    } else {
      done(`${event.name} is listed`);
    }
  }

  return (
    <>
      <DropdownRoot>
        <Button isIconOnly aria-label={`${event.name} actions`} size="sm" variant="ghost">
          <Ellipsis aria-hidden />
        </Button>
        <DropdownPopover placement="bottom end">
          <DropdownMenu
            aria-label={`${event.name} actions`}
            onAction={(key) => {
              if (key === 'view') {
                window.open(`${webUrl}/e/${event.slug}`, '_blank', 'noopener');
              } else if (key === 'approve') {
                void approve();
              } else {
                setDialog(key as EventDialog);
              }
            }}
          >
            <DropdownSection>
              <DropdownItem id="view" textValue="Open its page">
                <Eye aria-hidden />
                <Label>Open its page</Label>
              </DropdownItem>
            </DropdownSection>
            {canAct ? (
              <DropdownSection>
                {event.discovery !== 'APPROVED' ? (
                  <DropdownItem id="approve" textValue="List on Mela">
                    <CircleCheck aria-hidden />
                    <Label>List on Mela</Label>
                  </DropdownItem>
                ) : null}
                {event.discovery !== 'REJECTED' ? (
                  <DropdownItem id="reject" textValue="Don’t list">
                    <CircleXmark aria-hidden />
                    <Label>Don’t list</Label>
                  </DropdownItem>
                ) : null}
                {/*
                 * The keys are load-bearing. These two are the same element type in the same
                 * position, so without them React reuses the instance and only updates its props
                 * — including `id`. A React Aria collection node cannot change id, so it throws
                 * "Cannot change the id of an item", the whole page falls into the error boundary,
                 * and the row the caller was looking at freezes on its old state. The pair above
                 * is safe because `x ? <Item/> : null` unmounts rather than reuses.
                 */}
                {event.takenDownAt ? (
                  <DropdownItem key="restore" id="restore" textValue="Restore">
                    <ArrowUturnCcwLeft aria-hidden />
                    <Label>Restore</Label>
                  </DropdownItem>
                ) : (
                  <DropdownItem
                    key="take-down"
                    id="take-down"
                    textValue="Take down"
                    variant="danger"
                  >
                    <StopFill aria-hidden />
                    <Label>Take down</Label>
                  </DropdownItem>
                )}
              </DropdownSection>
            ) : null}
          </DropdownMenu>
        </DropdownPopover>
      </DropdownRoot>

      <EventActionDialog dialog={dialog} event={event} onClose={close} />
    </>
  );
}
