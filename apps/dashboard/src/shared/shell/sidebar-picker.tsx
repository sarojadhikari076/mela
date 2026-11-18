'use client';

import { ChevronDown } from '@gravity-ui/icons';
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

/** What the picker says about its list, in the account's language (decision 442). */
export type SidebarPickerWords = {
  /** The search field's, as in "Search events". */
  search: string;
  /** The list's name, as in "Events". */
  list: string;
  /** With nothing matching the search. */
  noMatch: string;
  /** The field with nothing chosen, as in "Choose an event". */
  placeholder: string;
};

export type SidebarPickerProps = {
  /** Says what's chosen, for a screen reader or a collapsed rail. */
  label: string;
  words: SidebarPickerWords;
  /**
   * What the collapsed rail shows with nothing chosen, in the thumbnail's place, because the
   * placeholder's words don't fit a rail 40px wide. Such as after switching to an organisation
   * whose events you haven't opened.
   */
  emptyIcon: ComponentType<SVGProps<SVGSVGElement>>;
  items: SidebarPickerItem[];
  selected: SidebarPickerItem | undefined;
  isCollapsed: boolean;
  /** A chevron beside a title instead of a field, as the event header's switcher is. */
  isChevron?: boolean;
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
  words,
  emptyIcon: EmptyIcon,
  items,
  selected,
  isCollapsed,
  isChevron = false,
  action,
  onChoose,
}: SidebarPickerProps) {
  const { contains } = useFilter({ sensitivity: 'base' });

  return (
    <Autocomplete
      aria-label={label}
      fullWidth={!isChevron}
      placeholder={words.placeholder}
      value={selected?.id ?? null}
      onChange={(key) => {
        if (typeof key === 'string') {
          onChoose(key);
        }
      }}
    >
      {isChevron ? (
        <Autocomplete.Trigger
          aria-label={label}
          className="size-8 min-h-8 w-8 shrink-0 justify-center rounded-md border-0 bg-transparent px-0 text-muted shadow-none hover:bg-default md:min-h-8"
        >
          <ChevronDown aria-hidden className="size-4" />
        </Autocomplete.Trigger>
      ) : (
        <Autocomplete.Trigger className={isCollapsed ? 'justify-center px-0' : 'gap-2 px-2'}>
          {/* The value fills the trigger, so on the rail it centres its own thumbnail. */}
          <Autocomplete.Value className={`min-w-0 ${isCollapsed ? 'flex justify-center' : ''}`}>
            {({ defaultChildren }) => {
              if (selected) {
                return (
                  <span className="flex min-w-0 items-center gap-2">
                    {selected.thumbnail}
                    {!isCollapsed && <span className="truncate font-medium">{selected.name}</span>}
                  </span>
                );
              }

              return isCollapsed ? (
                <span
                  aria-hidden
                  className="flex size-6 shrink-0 items-center justify-center rounded-sm border border-dashed border-border text-muted"
                >
                  <EmptyIcon className="size-3.5" />
                </span>
              ) : (
                defaultChildren
              );
            }}
          </Autocomplete.Value>
          {!isCollapsed && <Autocomplete.Indicator />}
        </Autocomplete.Trigger>
      )}
      <Autocomplete.Popover className="w-72 max-w-[calc(100vw-2rem)]" placement="bottom start">
        <Autocomplete.Filter filter={contains}>
          <SearchField autoFocus aria-label={words.search}>
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder={words.search} />
            </SearchField.Group>
          </SearchField>
          {/* One list, because a second one inside this popover repeats the first. */}
          <ListBox
            aria-label={words.list}
            items={action ? [...items, action] : items}
            renderEmptyState={() => (
              <Paragraph size="sm" className="p-4 text-center text-muted">
                {words.noMatch}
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
