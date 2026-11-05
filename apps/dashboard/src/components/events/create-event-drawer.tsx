'use client';

import { DrawerBody, DrawerCloseTrigger, DrawerHeader, DrawerHeading } from '@heroui/react';

import { SideDrawer } from '../../shared/side-drawer';

import { EventForm } from './event-form';

export type CreateEventDrawerProps = {
  organizationId: string;
  onClose: () => void;
};

/** Starts an event from wherever the organiser already is. Editing has its own Settings page. */
export function CreateEventDrawer({ organizationId, onClose }: CreateEventDrawerProps) {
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
