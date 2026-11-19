'use client';

import { Calendar, Plus } from '@gravity-ui/icons';
import { useTranslations } from 'next-intl';

import type { EventChoice } from '../../lib/event-choice';
import { EventArtwork } from '../event-artwork';

import { SidebarPicker, type SidebarPickerItem } from './sidebar-picker';

const NEW_EVENT = 'new-event';

function toItem(event: EventChoice): SidebarPickerItem {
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
  events: EventChoice[];
  selected: EventChoice | undefined;
  isCollapsed: boolean;
  onChoose: (eventId: string) => void;
  /** Starts a new event, from the foot of the list as the organisation picker does. Left out for a role that can't. */
  onCreate?: () => void;
};

/** The sidebar's event select: the event whose pages are listed under it (decision 890). */
export function EventPicker({
  events,
  selected,
  isCollapsed,
  onChoose,
  onCreate,
}: EventPickerProps) {
  const t = useTranslations('pickers');

  return (
    <SidebarPicker
      emptyIcon={Calendar}
      isCollapsed={isCollapsed}
      items={events.map(toItem)}
      label={selected ? t('event', { name: selected.name }) : t('noEvent')}
      selected={selected && toItem(selected)}
      words={{
        search: t('events.search'),
        list: t('events.list'),
        noMatch: t('events.noMatch'),
        placeholder: t('events.placeholder'),
      }}
      {...(onCreate && { action: { id: NEW_EVENT, label: t('events.new'), icon: Plus } })}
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
