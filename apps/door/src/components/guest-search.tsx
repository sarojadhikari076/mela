'use client';

import { Button, Chip, Input, Label, Paragraph, TextField } from '@heroui/react';
import { languageOf } from '@mela/contracts';
import type { ManifestTicket } from '@mela/contracts';
import { formatTimeIn } from '@mela/i18n';
import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';

import { liveAdmission, searchTickets, type DoorState } from '../lib/door-state';

const MIN_SEARCH_LENGTH = 2;

/** When a ticket got in and who let it in: this phone's own scans first, then what the manifest knows. */
function admissionOf(state: DoorState, ticketId: string) {
  const local = state.recent[ticketId];
  const known = liveAdmission(state, ticketId);

  return { admittedAt: local?.at ?? known?.at, byName: local?.byName ?? known?.byName ?? '' };
}

type Order = { code: string; buyerName: string; tickets: ManifestTicket[] };

/** The tickets found, one group per order, in the order they were found. */
function byOrder(tickets: ManifestTicket[]): Order[] {
  const orders = new Map<string, Order>();

  for (const ticket of tickets) {
    const order = orders.get(ticket.orderCode) ?? {
      code: ticket.orderCode,
      buyerName: ticket.buyerName,
      tickets: [],
    };

    order.tickets.push(ticket);
    orders.set(ticket.orderCode, order);
  }

  return [...orders.values()];
}

export type GuestSearchProps = {
  state: DoorState;
  timeZone: string;
  isBusy: boolean;
  onAdmit: (ticketIds: string[]) => void;
  onUndo: (ticketId: string) => void;
};

type OrderCardProps = Omit<GuestSearchProps, 'onAdmit'> & {
  order: Order;
  onAdmit: GuestSearchProps['onAdmit'];
};

/**
 * One order: who booked it, and each ticket on it with its own Let in. The order's one primary
 * lets everyone still outside in at once, which is what a group at the gate wants (decision 796).
 */
function OrderCard({ order, state, timeZone, isBusy, onAdmit, onUndo }: OrderCardProps) {
  const t = useTranslations('search');
  const language = languageOf(useLocale());
  const rows = order.tickets.map((ticket) => ({ ticket, ...admissionOf(state, ticket.id) }));
  const waiting = rows.filter(
    ({ ticket, admittedAt }) => ticket.status === 'VALID' && admittedAt === undefined,
  );

  return (
    <section
      aria-label={t('order', { name: order.buyerName })}
      className="flex flex-col rounded-xl bg-surface"
    >
      <header className="flex items-baseline justify-between gap-3 px-4 pt-4">
        <span className="truncate text-lg font-semibold">{order.buyerName}</span>
        <span className="shrink-0 text-sm text-muted tabular-nums">
          {t('orderCount', { count: rows.length, admitted: rows.length - waiting.length })}
        </span>
      </header>
      <span className="px-4 font-mono text-xs text-muted">{order.code}</span>
      <ul className="flex flex-col divide-y divide-separator px-4">
        {rows.map(({ ticket, admittedAt, byName }) => (
          <li key={ticket.id} className="flex min-h-16 items-center justify-between gap-3 py-3">
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{ticket.holderName}</span>
              <span className="truncate text-sm text-muted">
                {ticket.ticketName}
                {ticket.choices.length > 0 && `, ${ticket.choices.join(', ')}`}
              </span>
              <span className="font-mono text-xs text-muted">{ticket.manualCode}</span>
            </span>
            {ticket.status !== 'VALID' ? (
              <span className="shrink-0 font-semibold text-danger">{t('cancelled')}</span>
            ) : admittedAt ? (
              <span className="flex shrink-0 items-center gap-2">
                <Chip color="success" size="sm">
                  {t('inAt', {
                    time: formatTimeIn(admittedAt, { timeZone, language }),
                    name: byName,
                  })}
                </Chip>
                <Button
                  isDisabled={isBusy}
                  size="sm"
                  variant="tertiary"
                  onPress={() => {
                    onUndo(ticket.id);
                  }}
                >
                  {t('undo')}
                </Button>
              </span>
            ) : (
              <Button
                className="shrink-0"
                isDisabled={isBusy}
                variant="secondary"
                onPress={() => {
                  onAdmit([ticket.id]);
                }}
              >
                {t('letIn')}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {waiting.length >= 2 && (
        <div className="p-4 pt-1">
          <Button
            fullWidth
            isDisabled={isBusy}
            size="lg"
            onPress={() => {
              onAdmit(waiting.map(({ ticket }) => ticket.id));
            }}
          >
            {t('letInAll', { count: waiting.length })}
          </Button>
        </div>
      )}
    </section>
  );
}

/**
 * Searches what's on the phone, so it works with no signal, and groups what it finds by order.
 * Letting someone in goes through the same scan as the camera. Undo needs signal, because other
 * doors need to hear about it.
 */
export function GuestSearch(props: GuestSearchProps) {
  const t = useTranslations('search');
  const [query, setQuery] = useState('');
  const found = query.trim().length < MIN_SEARCH_LENGTH ? null : searchTickets(props.state, query);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <TextField fullWidth value={query} onChange={setQuery}>
        <Label>{t('label')}</Label>
        <Input autoComplete="off" placeholder={t('placeholder')} />
      </TextField>
      {found === null ? (
        <Paragraph size="sm" className="text-muted">
          {t('hint')}
        </Paragraph>
      ) : found.length === 0 ? (
        <Paragraph className="text-muted">{t('none')}</Paragraph>
      ) : (
        byOrder(found).map((order) => <OrderCard key={order.code} order={order} {...props} />)
      )}
    </div>
  );
}
