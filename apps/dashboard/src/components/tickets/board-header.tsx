'use client';

import { CircleInfo } from '@gravity-ui/icons';
import { Button, ScrollShadow, ToggleButton, Tooltip } from '@heroui/react';
import type { EventView } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { countSalesStates } from '../../lib/event-summary';
import type { BoardTicket } from '../../lib/ticket-timing';

import { SHOWN_BY_DEFAULT } from './use-board-filter';

export type FeeInfoProps = { feeMode: EventView['feeMode'] };

export function FeeInfo({ feeMode }: FeeInfoProps) {
  const [isOpen, setIsOpen] = useState(false);
  const t = useTranslations('tickets');

  return (
    <Tooltip delay={0} isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        isIconOnly
        aria-label={t('howFees')}
        size="sm"
        variant="ghost"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <CircleInfo aria-hidden />
      </Button>
      <Tooltip.Content className="max-w-xs" placement="bottom start">
        {t(`feeNote.${feeMode}`)}
      </Tooltip.Content>
    </Tooltip>
  );
}

export type BoardSummaryProps = {
  tickets: BoardTicket[];
  stateFilter: string;
  onStateFilterChange: (state: string) => void;
};

/**
 * The count in each state, each a filter. One line that scrolls sideways rather than wraps. Each
 * has a surface, as a toolbar's controls do, so the first starts on the board's edge and reads as
 * something to press (decision 904).
 */
export function BoardSummary({ tickets, stateFilter, onStateFilterChange }: BoardSummaryProps) {
  const t = useTranslations('tickets');

  return (
    <div aria-label={t('filterStatus')} role="group">
      <ScrollShadow hideScrollBar orientation="horizontal">
        <div className="flex w-max gap-2">
          {countSalesStates(tickets).map(({ state, count }) => (
            <ToggleButton
              key={state}
              className="whitespace-nowrap"
              isSelected={stateFilter === state}
              size="sm"
              onChange={(isSelected) => {
                onStateFilterChange(isSelected ? state : SHOWN_BY_DEFAULT);
              }}
            >
              {t(`summary.${state}`, { count })}
            </ToggleButton>
          ))}
        </div>
      </ScrollShadow>
    </div>
  );
}
