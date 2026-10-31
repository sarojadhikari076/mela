'use client';

import { Button, buttonVariants } from '@heroui/react';
import type { EventView } from '@ticketpulse/contracts';
import type { Route } from 'next';
import NextLink from 'next/link';
import { useState } from 'react';

import { EventEditDrawer } from './event-edit-drawer';

export function EventHeaderActions({
  organizationId,
  event,
  canEdit,
}: {
  organizationId: string;
  event: EventView;
  canEdit: boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div className="flex items-center gap-2">
      {canEdit && (
        <Button
          variant="secondary"
          onPress={() => {
            setIsEditing(true);
          }}
        >
          Edit event
        </Button>
      )}
      <NextLink
        className={buttonVariants({ variant: 'primary' })}
        href={`/events/${event.id}/tickets` as Route}
      >
        Manage tickets
      </NextLink>
      {isEditing && (
        <EventEditDrawer
          event={event}
          organizationId={organizationId}
          onClose={() => {
            setIsEditing(false);
          }}
        />
      )}
    </div>
  );
}
