'use client';

import { Card, Chip, Meter, Paragraph } from '@heroui/react';
import { formatMoney } from '@ticketpulse/i18n';
import type { ReactNode } from 'react';

import {
  TICKET_ITEM_TYPE_ICONS,
  TICKET_SALES_STATE_COLORS,
  TICKET_SALES_STATE_LABELS,
  TICKET_VISIBILITY_BADGES,
} from '../../lib/ticket-labels';
import type { BoardTicket } from '../../lib/ticket-timing';

const count = (value: number) => value.toLocaleString('en-GB');

function PriceLine({ ticket }: { ticket: BoardTicket }) {
  const { kind, price, buyerPays } = ticket;

  if (kind === 'FREE') {
    return <Paragraph className="font-medium">Free</Paragraph>;
  }

  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <Paragraph className="font-medium tabular-nums">
        {kind === 'DONATION' ? 'From ' : ''}
        {formatMoney(buyerPays)}
      </Paragraph>
      {buyerPays.amountMinor !== price.amountMinor && (
        <Paragraph size="sm" className="text-muted tabular-nums">
          You get {formatMoney(price)}
        </Paragraph>
      )}
    </div>
  );
}

function StockMeter({ ticket: { name, stock } }: { ticket: BoardTicket }) {
  const taken = stock.sold + stock.held;

  return (
    <div className="flex flex-col gap-1">
      <Meter
        aria-label={`${name}: ${count(taken)} of ${count(stock.capacity)} taken`}
        color={stock.available === 0 ? 'danger' : 'accent'}
        maxValue={Math.max(stock.capacity, 1)}
        size="sm"
        value={taken}
      >
        <Meter.Track>
          <Meter.Fill />
        </Meter.Track>
      </Meter>
      <Paragraph size="sm" className="text-muted tabular-nums">
        {count(stock.available)} left of {count(stock.capacity)}
      </Paragraph>
    </div>
  );
}

/** Only the facts an organiser scans for. Everything else is one click away in the editor. */
export function TicketCard({
  ticket,
  handle,
  menu,
  isOverlay = false,
}: {
  ticket: BoardTicket;
  handle?: ReactNode;
  menu?: ReactNode;
  isOverlay?: boolean;
}) {
  const { name, itemType, saleMode, salesState, visibility, minimumAge, timing, entry } = ticket;
  const Icon = TICKET_ITEM_TYPE_ICONS[itemType];
  const visibilityBadge = TICKET_VISIBILITY_BADGES[visibility];

  return (
    <Card className={`gap-3 p-3 ${isOverlay ? 'rotate-1 cursor-grabbing shadow-xl' : ''}`}>
      <div className="flex items-start gap-2">
        {handle}
        <Icon aria-hidden className="mt-0.5 shrink-0 text-muted" />
        <Card.Title className="min-w-0 flex-1 text-sm leading-5 break-words">{name}</Card.Title>
        {menu}
      </div>

      <PriceLine ticket={ticket} />
      <StockMeter ticket={ticket} />

      <div className="flex flex-wrap gap-1">
        <Chip color={TICKET_SALES_STATE_COLORS[salesState]} size="sm" variant="soft">
          {TICKET_SALES_STATE_LABELS[salesState]}
        </Chip>
        {saleMode === 'ADD_ON' && <Chip size="sm">Add-on</Chip>}
        {minimumAge !== null && <Chip size="sm">{minimumAge}+</Chip>}
        {visibilityBadge && <Chip size="sm">{visibilityBadge}</Chip>}
      </div>

      {(timing ?? entry) && (
        <div className="flex flex-col gap-0.5">
          {timing && (
            <Paragraph size="sm" className="text-muted">
              {timing}
            </Paragraph>
          )}
          {entry && (
            <Paragraph size="sm" className="text-muted">
              {entry}
            </Paragraph>
          )}
        </div>
      )}
    </Card>
  );
}
