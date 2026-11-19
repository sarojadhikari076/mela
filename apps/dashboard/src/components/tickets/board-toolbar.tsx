'use client';

import { Heading, ListBox, SearchField, Select } from '@heroui/react';
import { TICKET_SALES_STATES } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import type { BoardTicket } from '../../lib/ticket-timing';

import { BoardSummary } from './board-header';
import { SHOWN_BY_DEFAULT } from './use-board-filter';

export type BoardToolbarProps = {
  allTickets: BoardTicket[];
  query: string;
  onQueryChange: (query: string) => void;
  stateFilter: string;
  onStateFilterChange: (state: string) => void;
};

/**
 * The board's search and status filter, then the counts by state. Its title and Add category are
 * the Tickets section's, above the tabs (decision 896), so the board's own heading is for a
 * screen reader, keeping the columns' third level under a second.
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

  return (
    <div className="@container/board flex shrink-0 flex-col gap-2">
      <Heading className="sr-only" level={2}>
        {nav('board')}
      </Heading>
      <div className="flex min-w-0 items-center gap-2">
        <SearchField
          aria-label={t('search')}
          className="min-w-0 flex-1 @5xl/board:max-w-sm"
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
          className="w-36 shrink-0 @medium/board:w-44"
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
              {TICKET_SALES_STATES.map((state) => (
                <ListBox.Item key={state} id={state} textValue={labels(`salesState.${state}`)}>
                  {labels(`salesState.${state}`)}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
      <BoardSummary
        stateFilter={stateFilter}
        tickets={allTickets}
        onStateFilterChange={onStateFilterChange}
      />
    </div>
  );
}
