'use client';

import { Minus, Plus } from '@gravity-ui/icons';
import { Paragraph } from '@heroui/react';
import { BOX_OFFICE_MAX_QUANTITY, type BoxOfficeTicket } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { IconButton } from '@mela/ui';
import { useTranslations } from 'use-intl';

export type TicketStepperProps = {
  ticket: BoxOfficeTicket;
  quantity: number;
  onChange: (quantity: number) => void;
};

/** One ticket's line: its all-in price, what is left to sell, and big buttons for a busy gate. */
export function TicketStepper({ ticket, quantity, onChange }: TicketStepperProps) {
  const t = useTranslations('sell');
  const most = Math.min(ticket.available, BOX_OFFICE_MAX_QUANTITY);

  return (
    <li className="flex items-center justify-between gap-3 rounded-xl bg-surface p-3">
      <div className="flex min-w-0 flex-col">
        <span className="font-semibold">{ticket.name}</span>
        <span className="text-sm tabular-nums">{formatMoney(ticket.price)}</span>
        <Paragraph size="sm" className="text-muted">
          {ticket.isAllocated
            ? t('leftForYou', { count: ticket.available })
            : t('left', { count: ticket.available })}
        </Paragraph>
      </div>
      <div className="flex items-center gap-2">
        <IconButton
          icon={Minus}
          isDisabled={quantity === 0}
          label={t('fewer', { name: ticket.name })}
          size="lg"
          variant="secondary"
          onPress={() => {
            onChange(quantity - 1);
          }}
        />
        <span aria-live="polite" className="w-8 text-center text-xl font-semibold tabular-nums">
          {quantity}
        </span>
        <IconButton
          icon={Plus}
          isDisabled={quantity >= most}
          label={t('more', { name: ticket.name })}
          size="lg"
          variant="secondary"
          onPress={() => {
            onChange(quantity + 1);
          }}
        />
      </div>
    </li>
  );
}
