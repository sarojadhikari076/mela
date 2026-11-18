'use client';

import { Calendar } from '@gravity-ui/icons';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { EventChoice } from '../../lib/event-choice';
import { eventFromPath, eventHref } from '../../lib/navigation';
import { EventArtwork } from '../../shared/event-artwork';
import { SidebarPicker, type SidebarPickerItem } from '../../shared/shell/sidebar-picker';
import { useProgressRouter } from '../../shared/use-progress-router';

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

export type EventSwitcherProps = { events: EventChoice[]; currentId: string };

/** The chevron after an event's name: another event, on the same page of it. */
export function EventSwitcher({ events, currentId }: EventSwitcherProps) {
  const t = useTranslations('pickers');
  const nav = useTranslations('nav');
  const pathname = usePathname();
  const router = useProgressRouter();
  // An archived event stays reachable by its address, without crowding the list.
  const choices = events.filter(({ id, status }) => status !== 'ARCHIVED' || id === currentId);
  const selected = choices.find(({ id }) => id === currentId);

  if (choices.length < 2) {
    return null;
  }

  return (
    <SidebarPicker
      isChevron
      emptyIcon={Calendar}
      isCollapsed={false}
      items={choices.map(toItem)}
      label={nav('switchEvent')}
      selected={selected && toItem(selected)}
      words={{
        search: t('events.search'),
        list: t('events.list'),
        noMatch: t('events.noMatch'),
        placeholder: t('events.placeholder'),
      }}
      onChoose={(id) => {
        const event = choices.find((choice) => choice.id === id);

        if (event && id !== currentId) {
          // Comparing tickets across events means staying on Tickets, not going to the overview.
          const page = eventFromPath(pathname)?.rest.split('/').slice(0, 2).join('/') ?? '';

          router.push(eventHref(event, page));
        }
      }}
    />
  );
}
