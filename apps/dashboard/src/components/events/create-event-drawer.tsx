'use client';

import { DrawerBody, DrawerCloseTrigger, DrawerHeader, DrawerHeading } from '@heroui/react';

import { EventForm } from './event-form';
import { SideDrawer } from '../../shared/side-drawer';

/** Starts an event from wherever the organiser already is. Editing has its own Settings page. */
export function CreateEventDrawer({
  organizationId,
  onClose,
}: {
  organizationId: string;
  onClose: () => void;
}) {
  return (
    <SideDrawer label="Create event" width="lg" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader>
        <DrawerHeading>Create event</DrawerHeading>
      </DrawerHeader>
      <DrawerBody>
        <EventForm layout="panel" organizationId={organizationId} onSaved={onClose} />
      </DrawerBody>
    </SideDrawer>
  );
}
