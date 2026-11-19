'use client';

import { Heading, ListBox, SearchField, Select } from '@heroui/react';
import { useTranslations } from 'next-intl';

import { salesStateChoices } from '../../lib/event-summary';
import type { BoardTicket } from '../../lib/ticket-timing';

import { SHOWN_BY_DEFAULT } from './use-board-filter';

export type BoardToolbarProps = {
  allTickets: BoardTicket[];
  query: string;
  onQueryChange: (query: string) => void;
  stateFilter: string;
  onStateFilterChange: (state: string) => void;
};

/**
 * The board's search, then one status filter whose choices say how many tickets are in each
 * state (decision 906): a row of counts under it said the same as the filter beside it. Its title
 * and Add category are the Tickets section's, above the tabs (decision 896), so the board's own
 * heading is for a screen reader, keeping the columns' third level under a second.
 */
export function BoardToolbar({
  allTickets,
  query,
  onQueryChange,
  stateFilter,
  onStateFilterChange,
}: BoardToolbarProps) {
  const t = useTranslations('tickets');
  const nav = useTranslations('nav');
  const labels = useTranslations('ticketLabels');
  const states = salesStateChoices(allTickets);

  return (
    <div className="flex shrink-0 flex-col">
      <Heading className="sr-only" level={2}>
        {nav('board')}
      </Heading>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <SearchField
          aria-label={t('search')}
          className="min-w-0 flex-[1_1_14rem] sm:max-w-sm"
          value={query}
          onChange={onQueryChange}
        >
          <SearchField.Group>
            <SearchField.SearchIcon />
            <SearchField.Input className="w-full" placeholder={t('search')} />
            <SearchField.ClearButton />
          </SearchField.Group>
        </SearchField>
        <Select
          aria-label={t('filterStatus')}
          className="w-44 shrink-0"
          value={stateFilter}
          onChange={(value) => {
            onStateFilterChange(String(value));
          }}
        >
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              <ListBox.Item id={SHOWN_BY_DEFAULT} textValue={t('allTickets')}>
                {t('allTickets')}
                <ListBox.ItemIndicator />
              </ListBox.Item>
              {states.map(({ state, count }) => (
                <ListBox.Item key={state} id={state} textValue={labels(`salesState.${state}`)}>
                  <span className="flex flex-1 items-center justify-between gap-3">
                    {labels(`salesState.${state}`)}
                    <span className={`text-muted tabular-nums ${count === 0 ? 'opacity-60' : ''}`}>
                      {count}
                    </span>
                  </span>
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
    </div>
  );
}
