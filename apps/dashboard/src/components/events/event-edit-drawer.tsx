'use client';

import {
  DrawerBackdrop,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerContent,
  DrawerDialog,
  DrawerHeader,
  DrawerHeading,
  DrawerRoot,
} from '@heroui/react';
import type { EventView } from '@ticketpulse/contracts';

import { EventForm } from '../event-form';

/** Creates an event, or edits one, from wherever the organiser already is. */
export function EventEditDrawer({
  organizationId,
  event,
  onClose,
}: {
  organizationId: string;
  event?: EventView;
  onClose: () => void;
}) {
  const title = event ? 'Edit event' : 'Create event';

  return (
    <DrawerRoot>
      <DrawerBackdrop
        isOpen
        onOpenChange={(isOpen) => {
          if (!isOpen) {
            onClose();
          }
        }}
      >
        <DrawerContent className="sm:!w-[36rem] sm:!max-w-[36rem]" placement="right">
          <DrawerDialog aria-label={title}>
            <DrawerCloseTrigger />
            <DrawerHeader>
              <DrawerHeading>{title}</DrawerHeading>
            </DrawerHeader>
            <DrawerBody>
              <EventForm
                key={event?.id}
                isInDrawer
                organizationId={organizationId}
                event={event}
                onSaved={onClose}
              />
            </DrawerBody>
          </DrawerDialog>
        </DrawerContent>
      </DrawerBackdrop>
    </DrawerRoot>
  );
}
