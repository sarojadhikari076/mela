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

  /*
   * Fixed widths put these on two rows on a phone: a 192px search, a 176px select and a 160px
   * button is 528px of controls in 358px of screen. Each gives way by how much it can afford
   * to -- the search shrinks and grows, the select takes a narrower width where "All tickets"
   * still reads, and the button keeps its icon and hides its word, which stays the accessible
   * name rather than disappearing. One row, measured at 320px. Doc 04, "Layout across devices".
   */
  return (
    <div className="@container/board flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center gap-1">
          <Heading level={2} className="text-lg leading-tight">
            {t('heading')}
          </Heading>
          <FeeInfo feeMode={feeMode} />
        </div>
        <BoardSummary tickets={allTickets} />
      </div>
      {/*
        Beside the title when both fit, and the whole line under it when they don't. A fixed width
        pushed to the right left a gap at the start of that line on a tablet, out of step with
        the title above and the columns below.
      */}
      <div className="flex min-w-0 flex-1 basis-[34rem] items-center justify-end gap-2">
        <SearchField
          aria-label={t('search')}
          className="min-w-32 flex-1 @5xl/board:max-w-sm"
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
        {canEdit && (
          <Button className="shrink-0" variant="secondary" onPress={onAddCategory}>
            <Plus aria-hidden />
            <span className="sr-only @medium/board:not-sr-only">{t('addCategory')}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
