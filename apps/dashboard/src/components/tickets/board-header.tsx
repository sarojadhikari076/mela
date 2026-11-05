'use client';

import { CircleInfo } from '@gravity-ui/icons';
import { Button, Paragraph, Tooltip } from '@heroui/react';
import type { EventView, TicketSalesState } from '@ticketpulse/contracts';
import { useState } from 'react';

import { TICKET_SALES_STATE_LABELS } from '../../lib/labels/ticket-labels';
import type { BoardTicket } from '../../lib/ticket-timing';

const FEE_NOTES: Record<EventView['feeMode'], string> = {
  PASS_ON: "TicketPulse's fee is added to the price buyers pay, so you receive your full price.",
  ABSORB: "TicketPulse's fee comes out of your price, so buyers pay exactly what you set.",
};

export type FeeInfoProps = { feeMode: EventView['feeMode'] };

export function FeeInfo({ feeMode }: FeeInfoProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Tooltip delay={0} isOpen={isOpen} onOpenChange={setIsOpen}>
      <Button
        isIconOnly
        aria-label="How fees work"
        size="sm"
        variant="ghost"
        onPress={() => {
          setIsOpen(true);
        }}
      >
        <CircleInfo aria-hidden />
      </Button>
      <Tooltip.Content className="max-w-xs" placement="bottom start">
        {FEE_NOTES[feeMode]} Stripe&apos;s processing fee is charged separately.
      </Tooltip.Content>
    </Tooltip>
  );
}

export type BoardSummaryProps = { tickets: BoardTicket[] };

export function BoardSummary({ tickets }: BoardSummaryProps) {
  const counts = new Map<TicketSalesState, number>();

  for (const { salesState } of tickets) {
    counts.set(salesState, (counts.get(salesState) ?? 0) + 1);
  }

  const parts = [...counts]
    .filter(([state]) => state !== 'ARCHIVED')
    .map(([state, count]) => `${String(count)} ${TICKET_SALES_STATE_LABELS[state].toLowerCase()}`);

  return (
    <Paragraph size="sm" className="text-muted">
      {parts.join(' · ')}
    </Paragraph>
  );
}
