'use client';

import { Calendar, Plus } from '@gravity-ui/icons';

import type { SidebarEvent } from '../../lib/sidebar-event';
import { EventArtwork } from '../event-artwork';

import { SidebarPicker, type SidebarPickerItem } from './sidebar-picker';

const NEW_EVENT = 'new-event';

function toItem(event: SidebarEvent): SidebarPickerItem {
  return {
    id: event.id,
    name: event.name,
    detail: event.startsLabel,
    thumbnail: (
      <EventArtwork
        className="size-6 shrink-0 rounded-sm p-0 [&>span]:hidden"
        id={event.id}
        imageUrl={event.coverImageUrl}
        name={event.name}
      />
    ),
  };
}

export type EventPickerProps = {
  events: SidebarEvent[];
  selected: SidebarEvent | undefined;
  isCollapsed: boolean;
  onChoose: (eventId: string) => void;
  /** Starts a new event, from the foot of the list as the organisation picker does. Left out for a role that can't. */
  onCreate?: () => void;
};

export function EventPicker({
  events,
  selected,
  isCollapsed,
  onChoose,
  onCreate,
}: EventPickerProps) {
  return (
    <SidebarPicker
      emptyIcon={Calendar}
      isCollapsed={isCollapsed}
      items={events.map(toItem)}
      label={`Event: ${selected?.name ?? 'none chosen'}. Choose an event`}
      noun="events"
      placeholder="Choose an event"
      selected={selected && toItem(selected)}
      {...(onCreate && { action: { id: NEW_EVENT, label: 'New event', icon: Plus } })}
      onChoose={(id) => {
        if (id === NEW_EVENT) {
          onCreate?.();
        } else {
          onChoose(id);
        }
      }}
    />
  );
}
