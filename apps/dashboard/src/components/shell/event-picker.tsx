'use client';

import { Autocomplete, Label, ListBox, SearchField, useFilter } from '@heroui/react';

import type { SidebarEvent } from '../../lib/sidebar-event';
import { EventArtwork } from '../events/event-artwork';

function Thumbnail({ event }: { event: SidebarEvent }) {
  return (
    <EventArtwork
      className="size-6 shrink-0 rounded-sm p-0 [&>span]:hidden"
      id={event.id}
      imageUrl={event.coverImageUrl}
      name={event.name}
    />
  );
}

/** Searchable, because an organiser running a season can have dozens of events. */
export function EventPicker({
  events,
  selected,
  isCollapsed,
  onChoose,
}: {
  events: SidebarEvent[];
  selected: SidebarEvent | undefined;
  isCollapsed: boolean;
  onChoose: (eventId: string) => void;
}) {
  const { contains } = useFilter({ sensitivity: 'base' });

  return (
    <Autocomplete
      fullWidth
      aria-label={`Event: ${selected?.name ?? 'none chosen'}. Choose an event`}
      placeholder="Choose an event"
      value={selected?.id ?? null}
      onChange={(key) => {
        if (typeof key === 'string') {
          onChoose(key);
        }
      }}
    >
      <Autocomplete.Trigger className={isCollapsed ? 'justify-center px-0' : 'gap-2 px-2'}>
        <Autocomplete.Value className="min-w-0">
          {({ defaultChildren }) =>
            selected ? (
              <span className="flex min-w-0 items-center gap-2">
                <Thumbnail event={selected} />
                {!isCollapsed && <span className="truncate font-medium">{selected.name}</span>}
              </span>
            ) : (
              defaultChildren
            )
          }
        </Autocomplete.Value>
        {!isCollapsed && <Autocomplete.Indicator />}
      </Autocomplete.Trigger>
      <Autocomplete.Popover className="w-72 max-w-[calc(100vw-2rem)]" placement="bottom start">
        <Autocomplete.Filter filter={contains}>
          <SearchField autoFocus aria-label="Search events">
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder="Search events" />
            </SearchField.Group>
          </SearchField>
          <ListBox
            aria-label="Events"
            items={events}
            renderEmptyState={() => (
              <p className="p-4 text-center text-sm text-muted">No events match that.</p>
            )}
          >
            {(event: SidebarEvent) => (
              <ListBox.Item id={event.id} textValue={event.name}>
                <Thumbnail event={event} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <Label className="truncate">{event.name}</Label>
                  <span className="text-xs text-muted">{event.startsLabel}</span>
                </span>
                <ListBox.ItemIndicator />
              </ListBox.Item>
            )}
          </ListBox>
        </Autocomplete.Filter>
      </Autocomplete.Popover>
    </Autocomplete>
  );
}
