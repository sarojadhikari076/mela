'use client';

import { Autocomplete, Label, ListBox, Paragraph, SearchField, useFilter } from '@heroui/react';
import type { ComponentType, ReactNode, SVGProps } from 'react';

export type SidebarPickerItem = {
  id: string;
  name: string;
  detail: string;
  thumbnail: ReactNode;
};

/** A row under the list, such as creating a new one. */
export type SidebarPickerAction = {
  id: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

export type SidebarPickerProps = {
  /** Says what's chosen, for a screen reader or a collapsed rail. */
  label: string;
  /** Plural, as in "Search events". */
  noun: string;
  items: SidebarPickerItem[];
  selected: SidebarPickerItem | undefined;
  isCollapsed: boolean;
  action?: SidebarPickerAction;
  onChoose: (id: string) => void;
};

/**
 * The sidebar's one kind of switcher, for organisations and events. A field that shows what you're
 * in, and opens a searchable list, because someone running a season can have dozens of either. On
 * the collapsed rail it's only the thumbnail.
 */
export function SidebarPicker({
  label,
  noun,
  items,
  selected,
  isCollapsed,
  action,
  onChoose,
}: SidebarPickerProps) {
  const { contains } = useFilter({ sensitivity: 'base' });

  return (
    <Autocomplete
      fullWidth
      aria-label={label}
      placeholder={`Choose ${noun}`}
      value={selected?.id ?? null}
      onChange={(key) => {
        if (typeof key === 'string') {
          onChoose(key);
        }
      }}
    >
      <Autocomplete.Trigger className={isCollapsed ? 'justify-center px-0' : 'gap-2 px-2'}>
        {/*
          The preset gives the value `flex: 1 1 0%`, so it fills the trigger and the trigger's own
          `justify-center` never reaches the thumbnail inside it. On the collapsed rail that would
          leave the thumbnail against the start edge, 7.5px off the centre every nav icon sits on.
          The value centres its own contents instead.
        */}
        <Autocomplete.Value className={`min-w-0 ${isCollapsed ? 'flex justify-center' : ''}`}>
          {({ defaultChildren }) =>
            selected ? (
              <span className="flex min-w-0 items-center gap-2">
                {selected.thumbnail}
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
          <SearchField autoFocus aria-label={`Search ${noun}`}>
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder={`Search ${noun}`} />
            </SearchField.Group>
          </SearchField>
          {/* One list, because a second one inside this popover repeats the first. */}
          <ListBox
            aria-label={noun}
            items={action ? [...items, action] : items}
            renderEmptyState={() => (
              <Paragraph size="sm" className="p-4 text-center text-muted">
                No {noun} match that.
              </Paragraph>
            )}
          >
            {(item: SidebarPickerItem | SidebarPickerAction) =>
              'icon' in item ? (
                <ListBox.Item id={item.id} textValue={item.label}>
                  <item.icon aria-hidden className="size-4 shrink-0 text-muted" />
                  <Label>{item.label}</Label>
                </ListBox.Item>
              ) : (
                <ListBox.Item id={item.id} textValue={item.name}>
                  {item.thumbnail}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <Label className="truncate">{item.name}</Label>
                    <span className="text-xs text-muted">{item.detail}</span>
                  </span>
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              )
            }
          </ListBox>
        </Autocomplete.Filter>
      </Autocomplete.Popover>
    </Autocomplete>
  );
}
