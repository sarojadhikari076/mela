'use client';

import { Plus } from '@gravity-ui/icons';
import { Button, Heading, ListBox, SearchField, Select } from '@heroui/react';
import { TICKET_SALES_STATES, type EventView } from '@mela/contracts';
import { useTranslations } from 'next-intl';

import type { BoardTicket } from '../../lib/ticket-timing';

import { BoardSummary, FeeInfo } from './board-header';
import { SHOWN_BY_DEFAULT } from './use-board-filter';

export type BoardToolbarProps = {
  feeMode: EventView['feeMode'];
  allTickets: BoardTicket[];
  query: string;
  onQueryChange: (query: string) => void;
  stateFilter: string;
  onStateFilterChange: (state: string) => void;
  canEdit: boolean;
  onAddCategory: () => void;
};

/**
 * The board's title, search, status filter and Add category, then the counts by state. Below
 * 600px of board the search takes a line of its own under the title (UX-19).
 */
export function BoardToolbar({
  feeMode,
  allTickets,
  query,
  onQueryChange,
  stateFilter,
  onStateFilterChange,
  canEdit,
  onAddCategory,
}: BoardToolbarProps) {
  const t = useTranslations('tickets');
  const labels = useTranslations('ticketLabels');

  return (
    <div className="@container/board flex shrink-0 flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-1">
          {/* The page's own title, as every event page but the overview starts (decision 890). */}
          <Heading
            level={1}
            className="font-display text-2xl leading-tight font-semibold tracking-tight"
          >
            {t('heading')}
          </Heading>
          <FeeInfo feeMode={feeMode} />
        </div>
        {canEdit && (
          <Button
            className="ml-auto shrink-0 @medium/board:order-last @medium/board:ml-0"
            variant="secondary"
            onPress={onAddCategory}
          >
            <Plus aria-hidden />
            {t('addCategory')}
          </Button>
        )}
        <div className="flex min-w-0 basis-full items-center gap-2 @medium/board:flex-1 @medium/board:basis-auto @medium/board:justify-end">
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
      </div>
      <BoardSummary
        stateFilter={stateFilter}
        tickets={allTickets}
        onStateFilterChange={onStateFilterChange}
      />
    </div>
  );
}
