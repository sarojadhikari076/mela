'use client';

import { Card, Chip, Meter, Paragraph } from '@heroui/react';
import { formatMoney } from '@mela/i18n';
import { STATUS_TONES, StatusChip } from '@mela/ui';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { TICKET_ITEM_TYPE_ICONS } from '../../lib/labels/ticket-labels';
import type { BoardTicket } from '../../lib/ticket-timing';

export type PriceLineProps = { ticket: BoardTicket };

function PriceLine({ ticket }: PriceLineProps) {
  const { kind, price, buyerPays } = ticket;
  const t = useTranslations('tickets.card');

  if (kind === 'FREE') {
    return <Paragraph className="font-medium">{t('free')}</Paragraph>;
  }

  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      <Paragraph className="font-medium tabular-nums">
        {kind === 'DONATION'
          ? t('from', { price: formatMoney(buyerPays) })
          : formatMoney(buyerPays)}
      </Paragraph>
      {buyerPays.amountMinor !== price.amountMinor && (
        <Paragraph size="sm" className="text-muted tabular-nums">
          {t('youGet', { price: formatMoney(price) })}
        </Paragraph>
      )}
    </div>
  );
}

export type StockMeterProps = { ticket: BoardTicket };

function StockMeter({ ticket: { name, stock } }: StockMeterProps) {
  const taken = stock.sold + stock.held;
  const t = useTranslations('tickets.card');

  return (
    <div className="flex flex-col gap-0.5">
      <Meter
        aria-label={t('taken', { name, taken, capacity: stock.capacity })}
        color={stock.available === 0 ? 'danger' : 'success'}
        maxValue={Math.max(stock.capacity, 1)}
        size="sm"
        value={taken}
      >
        <Meter.Track>
          <Meter.Fill />
        </Meter.Track>
      </Meter>
      <Paragraph size="sm" className="text-muted tabular-nums">
        {t('left', { available: stock.available, capacity: stock.capacity })}
      </Paragraph>
    </div>
  );
}

export type TicketCardProps = {
  ticket: BoardTicket;
  controls?: ReactNode;
  isOverlay?: boolean;
  /** The whole card is the target, while the title stays the one thing a keyboard stops on. */
  onOpen?: () => void;
};

/**
 * Only the facts an organiser scans for. Everything else is one click away in the editor. On the
 * board it sits flat in its column, with a line between tickets, and only lifts off while dragged.
 */
export function TicketCard({ ticket, controls, isOverlay = false, onOpen }: TicketCardProps) {
  const { name, itemType, saleMode, salesState, visibility, minimumAge, timing, entry } = ticket;
  const optionCount = ticket.optionGroupIds.length;
  const Icon = TICKET_ITEM_TYPE_ICONS[itemType];
  const t = useTranslations('tickets.card');
  const labels = useTranslations('ticketLabels');
  const visibilityBadge = visibility === 'PUBLIC' ? null : labels(`visibilityBadge.${visibility}`);

  return (
    <Card
      className={`relative gap-1.5 px-3 py-2.5 ${isOverlay ? 'rotate-1 cursor-grabbing shadow-xl' : 'rounded-none bg-transparent shadow-none'}`}
    >
      <div className="flex items-start gap-2">
        {ticket.imageUrl ? (
          <Image
            unoptimized
            alt=""
            className="mt-0.5 size-5 shrink-0 rounded object-cover"
            height={20}
            src={ticket.imageUrl}
            width={20}
          />
        ) : (
          <Icon aria-hidden className="mt-0.5 shrink-0 text-muted" />
        )}
        <Card.Title className="min-w-0 flex-1 text-sm leading-5 break-words">
          {onOpen ? (
            // Plain, because it's the card's whole-card target and must look like the title.
            <button
              className="text-left outline-none after:absolute after:inset-0 hover:underline focus-visible:underline"
              type="button"
              onClick={onOpen}
            >
              {name}
            </button>
          ) : (
            name
          )}
        </Card.Title>
        {controls}
      </div>

      <PriceLine ticket={ticket} />
      <StockMeter ticket={ticket} />

      <div className="flex flex-wrap gap-1">
        <StatusChip tone={STATUS_TONES.ticket[salesState]}>
          {labels(`salesState.${salesState}`)}
        </StatusChip>
        {saleMode === 'ADD_ON' && <Chip size="sm">{t('addOn')}</Chip>}
        {minimumAge !== null && <Chip size="sm">{t('age', { age: minimumAge })}</Chip>}
        {visibilityBadge && <Chip size="sm">{visibilityBadge}</Chip>}
        {optionCount > 0 && <Chip size="sm">{t('options', { count: optionCount })}</Chip>}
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
