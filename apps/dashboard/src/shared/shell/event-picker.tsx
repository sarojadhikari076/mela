'use client';

import type { SidebarEvent } from '../../lib/sidebar-event';
import { EventArtwork } from '../event-artwork';

import { SidebarPicker, type SidebarPickerItem } from './sidebar-picker';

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
};

export function EventPicker({ events, selected, isCollapsed, onChoose }: EventPickerProps) {
  return (
    <SidebarPicker
      isCollapsed={isCollapsed}
      items={events.map(toItem)}
      label={`Event: ${selected?.name ?? 'none chosen'}. Choose an event`}
      noun="events"
      selected={selected && toItem(selected)}
      onChoose={onChoose}
    />
  );
}
