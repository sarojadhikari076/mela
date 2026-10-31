'use client';

import { DrawerBody, DrawerCloseTrigger, DrawerHeader, DrawerHeading } from '@heroui/react';
import type { EventView } from '@ticketpulse/contracts';

import { EventForm } from '../event-form';
import { SideDrawer } from '../side-drawer';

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
    <SideDrawer label={title} width="lg" onClose={onClose}>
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
    </SideDrawer>
  );
}
