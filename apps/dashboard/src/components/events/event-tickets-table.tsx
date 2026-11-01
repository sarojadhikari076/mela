'use client';

import {
  Chip,
  Meter,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
} from '@heroui/react';
import type { CategoryView, TicketTypeView } from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';

import { TICKET_SALES_STATE_COLORS, TICKET_SALES_STATE_LABELS } from '../../lib/ticket-labels';

const COLUMN_COUNT = 5;
const WIDE_ONLY = 'hidden lg:table-cell';
const SMALL_UP = 'hidden sm:table-cell';

const count = (value: number) => value.toLocaleString('en-GB');

function priceOf({ kind, buyerPays }: TicketTypeView): string {
  if (kind === 'DONATION') {
    return 'Pay what you like';
  }

  return kind === 'FREE' ? 'Free' : formatMoney(buyerPays);
}

/** `available` is the only stock figure that's true of one ticket when pools are shared. */
function Stock({ ticket }: { ticket: TicketTypeView }) {
  const { capacity, available } = ticket.stock;
  const used = capacity > 0 ? ((capacity - available) / capacity) * 100 : 0;

  return (
    <div className="flex min-w-32 flex-col gap-1">
      <span className="text-sm tabular-nums">
        {count(available)} <span className="text-muted">of {count(capacity)}</span>
      </span>
      <Meter aria-label={`${ticket.name} stock used`} size="sm" value={used}>
        <Meter.Track>
          <Meter.Fill />
        </Meter.Track>
      </Meter>
    </div>
  );
}

export function EventTicketsTable({
  categories,
  tickets,
}: {
  categories: CategoryView[];
  tickets: TicketTypeView[];
}) {
  // A heading with nothing under it is only noise on an overview.
  const groups = categories
    .map((category) => ({
      category,
      items: tickets.filter(({ categoryId }) => categoryId === category.id),
    }))
    .filter(({ items }) => items.length > 0);

  return (
    <TableRoot variant="secondary">
      <TableScrollContainer>
        <TableContent aria-label="Tickets by category">
          <TableHeader>
            <TableColumn isRowHeader>Ticket</TableColumn>
            <TableColumn className={SMALL_UP}>Status</TableColumn>
            <TableColumn className="text-end">Buyers pay</TableColumn>
            <TableColumn className={`text-end ${WIDE_ONLY}`}>You receive</TableColumn>
            <TableColumn className={SMALL_UP}>Left to sell</TableColumn>
          </TableHeader>
          <TableBody>
            {groups.flatMap(({ category, items }) => [
              <TableRow key={category.id}>
                <TableCell
                  className="bg-default/40 py-2 text-xs font-medium text-muted"
                  colSpan={COLUMN_COUNT}
                >
                  {category.name} · {items.length}
                </TableCell>
              </TableRow>,
              ...items.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell>
                    <div className="flex min-w-0 flex-col items-start gap-1">
                      <span className="font-medium">{ticket.name}</span>
                      <span className="flex flex-wrap items-center gap-2 sm:hidden">
                        <Chip
                          color={TICKET_SALES_STATE_COLORS[ticket.salesState]}
                          size="sm"
                          variant="soft"
                        >
                          {TICKET_SALES_STATE_LABELS[ticket.salesState]}
                        </Chip>
                        <span className="text-xs text-muted tabular-nums">
                          {count(ticket.stock.available)} left
                        </span>
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className={SMALL_UP}>
                    <Chip
                      color={TICKET_SALES_STATE_COLORS[ticket.salesState]}
                      size="sm"
                      variant="soft"
                    >
                      {TICKET_SALES_STATE_LABELS[ticket.salesState]}
                    </Chip>
                  </TableCell>
                  <TableCell className="text-end tabular-nums">{priceOf(ticket)}</TableCell>
                  <TableCell className={`text-end tabular-nums text-muted ${WIDE_ONLY}`}>
                    {ticket.kind === 'PAID' ? formatMoney(ticket.organiserReceives) : '–'}
                  </TableCell>
                  <TableCell className={SMALL_UP}>
                    <Stock ticket={ticket} />
                  </TableCell>
                </TableRow>
              )),
            ])}
          </TableBody>
        </TableContent>
      </TableScrollContainer>
    </TableRoot>
  );
}
