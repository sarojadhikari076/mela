'use client';

import { Xmark } from '@gravity-ui/icons';
import { Button, ListBox, SearchField, Select } from '@heroui/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { useList } from './list-scope';

const SEARCH_DELAY_MS = 300;
const EVERYTHING = 'all';

export type ListFilter = {
  /** The address parameter, which is also the API's. */
  param: string;
  label: string;
  /** What "no filter" is called, such as "All statuses". */
  allLabel: string;
  options: readonly { value: string; label: string }[];
};

function FilterSelect({ param, label, allLabel, options }: ListFilter) {
  const { params, change } = useList();
  const current = params.get(param);

  return (
    <Select
      aria-label={label}
      /*
       * `basis-40` is what the row wraps on, so two filters sit side by side from about 350px and
       * stack below that, and `grow` fills the line either way instead of leaving a ragged edge
       * beside the full-width search. From `sm` they are their own width again, as before.
       */
      className="min-w-40 grow basis-40 sm:w-auto sm:grow-0 sm:basis-auto"
      // A value that isn't offered, from an old link, reads as no filter.
      value={options.some(({ value }) => value === current) ? current : EVERYTHING}
      onChange={(value) => {
        change({ [param]: value === EVERYTHING ? null : String(value) });
      }}
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {[{ value: EVERYTHING, label: allLabel }, ...options].map((option) => (
            <ListBox.Item key={option.value} id={option.value} textValue={option.label}>
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export type ListSearchProps = { label: string };

/** Typing waits for a pause, so a word isn't one server render per letter. */
function ListSearch({ label }: ListSearchProps) {
  const { params, replace } = useList();
  const current = params.get('q') ?? '';
  const [text, setText] = useState(current);
  const [seen, setSeen] = useState(current);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The address can change without typing, through Clear filters or the back button.
  if (current !== seen) {
    setSeen(current);
    setText(current);
  }

  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  function type(value: string) {
    setText(value);
    clearTimeout(timer.current);
    // `replace`, because each pause in a word would otherwise be its own history entry. The scope
    // reads the live address when this fires, so a filter chosen inside the wait isn't dropped.
    timer.current = setTimeout(() => {
      replace({ q: value.trim() === '' ? null : value.trim() });
    }, SEARCH_DELAY_MS);
  }

  return (
    <SearchField aria-label={label} className="w-full sm:w-72" value={text} onChange={type}>
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder={label} />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}

export type ListToolbarProps = {
  searchLabel?: string;
  filters?: readonly ListFilter[];
  children?: ReactNode;
};

/** One row above the list, with filters on the left and the page's own actions on the right. */
export function ListToolbar({ searchLabel, filters = [], children }: ListToolbarProps) {
  const { params, change } = useList();
  const isFiltered = filters.some(({ param }) => params.has(param)) || params.has('q');

  return (
    <div className="flex flex-wrap items-center gap-2">
      {searchLabel && <ListSearch label={searchLabel} />}
      {filters.map((filter) => (
        <FilterSelect key={filter.param} {...filter} />
      ))}
      {isFiltered && (
        <Button
          variant="ghost"
          onPress={() => {
            change(
              Object.fromEntries(
                ['q', ...filters.map(({ param }) => param)].map((key) => [key, null]),
              ),
            );
          }}
        >
          <Xmark aria-hidden />
          Clear filters
        </Button>
      )}
      {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
    </div>
  );
}
