'use client';

import { Funnel, Xmark } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DrawerBody,
  DrawerHeader,
  DrawerHeading,
  Label,
  ListBox,
  SearchField,
  Select,
} from '@heroui/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { SideDrawer } from '../side-drawer';

import { DayRangeFilter } from './day-range-filter';
import { useList } from './list-scope';

const SEARCH_DELAY_MS = 300;
const EVERYTHING = 'all';

/**
 * A toolbar button's words, kept for a screen reader and taken off the screen until the row is
 * wide enough to spend on them.
 *
 * Three actions with their labels is about 470px of button, which is how the promotions toolbar
 * came to be three rows deep on a phone -- and, until this moved, two rows on an iPad. `sr-only`
 * rather than `hidden` is the whole point: the word stays the button's accessible name, so
 * nothing is lost to anyone who cannot read the icon -- it is only the screen that stops
 * spending a row on it.
 *
 * **A label is the first thing a crowded row gives up, and a filter's value is the last.** An
 * action's icon plus its accessible name say what it does; a filter's *value* -- "All statuses",
 * "8 Nov – 9 Nov" -- cannot be read off an icon at all, and losing it means losing what the list
 * is currently showing. So a word on a button is a large toolbar's luxury, while the filters come
 * back at medium, and a row too full for both keeps the one that carries information.
 *
 * **Large, not expanded**, and promotions is why: its two filters, Clear filters and three
 * labelled actions come to 817px before the search has a pixel, so the row broke anywhere under
 * about 1,000 -- which includes an 840px toolbar, the width at which `@expanded` had just turned
 * the words on. Measured at 1,200 every toolbar in the dashboard clears it with 250px to spare.
 * A 1440 laptop with the sidebar open is 1,152 and so keeps the icons; collapsing the sidebar
 * buys the words, which is the same trade the column tiers make.
 *
 * Only for buttons inside a `ListToolbar`, which is what `@container/toolbar` names.
 *
 * Written as "hidden, then shown from 600" rather than "hidden below 600" because **Tailwind
 * 4.3.3 emits no CSS at all for `@max-[<length>]/<name>:`** -- a named container with an
 * arbitrary max-width. The class lands in the DOM and nothing styles it, which is silent: the
 * markup looks right and the page is unchanged. Only `@min-` variants are used here for that
 * reason; if a max-width query is ever unavoidable, write it as real CSS in `globals.css`, the
 * way the card layout does.
 */
export type ToolbarLabelProps = { children: ReactNode };

export function ToolbarLabel({ children }: ToolbarLabelProps) {
  return <span className="sr-only @large/toolbar:not-sr-only">{children}</span>;
}

export type ListSelectFilter = {
  kind?: 'select';
  /** The address parameter, which is also the API's. */
  param: string;
  label: string;
  /** What "no filter" is called, such as "All statuses". */
  allLabel: string;
  options: readonly { value: string; label: string }[];
};

/** A range of calendar days, which takes two parameters rather than one. */
export type ListDayRangeFilter = {
  kind: 'days';
  fromParam: string;
  toParam: string;
  label: string;
  allLabel: string;
};

export type ListFilter = ListSelectFilter | ListDayRangeFilter;

/** Everything in the address this filter owns. A day range owns both ends of itself. */
function paramsOf(filter: ListFilter): string[] {
  return filter.kind === 'days' ? [filter.fromParam, filter.toParam] : [filter.param];
}

const keyOf = (filter: ListFilter) => paramsOf(filter).join('-');

export type FilterSelectProps = ListSelectFilter & { className?: string };

function FilterSelect({ param, label, allLabel, options, className = '' }: FilterSelectProps) {
  const { params, change } = useList();
  const current = params.get(param);

  return (
    <Select
      aria-label={label}
      // Full width in the sheet, its own width in the row -- set by whichever one rendered it
      // rather than by a breakpoint, which got it wrong the moment the sheet started opening at
      // widths the breakpoint called wide.
      className={`min-w-0 ${className}`}
      // A value that isn't offered, from an old link, reads as no filter.
      value={options.some(({ value }) => value === current) ? current : EVERYTHING}
      onChange={(value) => {
        change({ [param]: value === EVERYTHING ? null : String(value) });
      }}
    >
      <Select.Trigger>
        {/*
          A filter's value is written by whoever named the thing -- a batch, an event -- and the
          preset lets it wrap, so one long name grows the control, then the row, then the number
          of rows. It truncates instead: the width the toolbar's arithmetic assumes stays an
          assumption that holds, and the whole name is still in the list behind it.
        */}
        <Select.Value className="truncate" />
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
    <SearchField
      aria-label={label}
      // Fills whatever the toolbar hands it; the cap is on that wrapper, not here.
      className="w-full min-w-0"
      value={text}
      onChange={type}
    >
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder={label} />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}

/**
 * How many filters a **medium** toolbar can take in its row beside a search and an action. A
 * select is about 110px and the row has roughly 330px to spare at 600px, so two clear it and
 * three do not.
 */
const INLINE_AT_MEDIUM = 2;

/**
 * Both shapes written out in full, because Tailwind scans source text: a class built by joining
 * strings at runtime is a class it never sees and never emits.
 */
const ROOM = {
  medium: { funnel: '@medium/toolbar:hidden', inline: 'hidden @medium/toolbar:contents' },
  expanded: { funnel: '@expanded/toolbar:hidden', inline: 'hidden @expanded/toolbar:contents' },
};

export type FilterControlProps = { filter: ListFilter; isInline?: boolean };

/** Either kind, sized by where it is: its own width in the row, a filled cell in the sheet. */
function FilterControl({ filter, isInline = false }: FilterControlProps) {
  // 12rem is about as wide as a filter gets before it is eating someone else's room; past that
  // the value truncates. In the sheet there is a column to fill and no neighbour to crowd.
  const className = isInline ? 'w-auto max-w-48' : 'w-full';

  return filter.kind === 'days' ? (
    <DayRangeFilter {...filter} className={className} />
  ) : (
    <FilterSelect {...filter} className={className} />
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
  const [isFiltering, setIsFiltering] = useState(false);
  const room = filters.length > INLINE_AT_MEDIUM ? ROOM.expanded : ROOM.medium;
  const isSet = (filter: ListFilter) => paramsOf(filter).some((key) => params.has(key));
  const isFiltered = filters.some(isSet) || params.has('q');
  const activeCount = filters.filter(isSet).length;

  function clearAll() {
    change(Object.fromEntries(['q', ...filters.flatMap(paramsOf)].map((key) => [key, null])));
  }

  return (
    /*
     * Two shapes, decided by the toolbar's own width rather than the window's (doc 04, "Layout
     * across devices").
     *
     * **Compact keeps the search in the open and puts the filters in a sheet**, behind one button
     * that carries the number applied. Laying them out in the row instead cost a row each: on the
     * orders page a phone met a search, a status filter and a Download before a single order, and
     * on promotions four rows of controls above the first code. The pattern is the usual answer
     * for a list on a phone -- the search is what people reach for, the filters are occasional and
     * worth a deliberate trip, and a count on the button says what is already on without spending
     * a line to say it. The sheet is also where a filter has room to be a full-width control with
     * its label, rather than a half-width select cut to fit.
     *
     * The filters come back into the row **once the row can hold them**, which is not one width
     * for every list. A select is about 110px, so two of them fit a medium toolbar beside a
     * search and an action and three do not: Orders at 736px -- an iPad, or a laptop with the
     * sidebar open -- came to 288 + 331 + 119 and 32 of gaps, 770 in 736, and put Download on a
     * row of its own. Three or more therefore wait for expanded, where the arithmetic clears,
     * and until then they stay in the sheet, which is a shape that already works.
     */
    <div className="@container/toolbar">
      <div className="flex flex-wrap items-center gap-2">
        {searchLabel && (
          // The search gives way first, because a short search field is still a search field
          // while a wrapped row is a second row. 8rem holds "Search tick..." and the clear button.
          <div className="min-w-32 flex-1 @medium/toolbar:max-w-72">
            <ListSearch label={searchLabel} />
          </div>
        )}
        {filters.length > 0 && (
          // The word "Filters" costs about 70px and the funnel says it, so on compact the label
          // becomes the accessible name and the count stays visible -- which is the part that
          // could not be worked out from the icon.
          <Button
            aria-label={activeCount > 0 ? `Filters, ${String(activeCount)} applied` : 'Filters'}
            className={`shrink-0 ${room.funnel}`}
            variant="secondary"
            onPress={() => {
              setIsFiltering(true);
            }}
          >
            <Funnel aria-hidden />
            {activeCount > 0 && (
              <Chip aria-hidden color="accent" size="sm" variant="soft">
                {activeCount}
              </Chip>
            )}
          </Button>
        )}
        <div className={room.inline}>
          {filters.map((filter) => (
            <FilterControl key={keyOf(filter)} isInline filter={filter} />
          ))}
          {isFiltered && (
            <Button aria-label="Clear filters" variant="ghost" onPress={clearAll}>
              <Xmark aria-hidden />
              <ToolbarLabel>Clear filters</ToolbarLabel>
            </Button>
          )}
        </div>
        {children && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 @medium/toolbar:ml-auto">
            {children}
          </div>
        )}
      </div>
      {isFiltering && (
        <SideDrawer
          label="Filters"
          width="sm"
          onClose={() => {
            setIsFiltering(false);
          }}
        >
          <DrawerHeader>
            <DrawerHeading>Filters</DrawerHeading>
          </DrawerHeader>
          <DrawerBody className="flex flex-col gap-4">
            {filters.map((filter) => (
              <div key={keyOf(filter)} className="flex flex-col gap-1.5">
                <Label>{filter.label}</Label>
                <FilterControl filter={filter} />
              </div>
            ))}
            {isFiltered && (
              <Button
                variant="ghost"
                onPress={() => {
                  clearAll();
                  setIsFiltering(false);
                }}
              >
                <Xmark aria-hidden />
                Clear filters
              </Button>
            )}
          </DrawerBody>
        </SideDrawer>
      )}
    </div>
  );
}
