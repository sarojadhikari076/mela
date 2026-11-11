'use client';

import { CircleInfo } from '@gravity-ui/icons';
import { Button, Paragraph, Tooltip } from '@heroui/react';
import type { EventView, TicketSalesState } from '@mela/contracts';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import type { BoardTicket } from '../../lib/ticket-timing';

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

export type BoardSummaryProps = { tickets: BoardTicket[] };

export function BoardSummary({ tickets }: BoardSummaryProps) {
  const t = useTranslations('tickets.summary');
  const counts = new Map<Exclude<TicketSalesState, 'ARCHIVED'>, number>();

  for (const { salesState } of tickets) {
    if (salesState !== 'ARCHIVED') {
      counts.set(salesState, (counts.get(salesState) ?? 0) + 1);
    }
  }

  const parts = [...counts].map(([state, count]) => t(state, { count }));

  return (
    <Paragraph size="sm" className="text-muted">
      {parts.join(' · ')}
    </Paragraph>
  );
}
