'use client';

import {
  Chip,
  TableBody,
  TableCell,
  TableColumn,
  TableContent,
  TableHeader,
  TableRoot,
  TableRow,
  TableScrollContainer,
} from '@heroui/react';
import type { CategoryView, TicketTypeView } from '@mela/contracts';
import { formatCount, formatMoney } from '@mela/i18n';

import {
  TICKET_SALES_STATE_COLORS,
  TICKET_SALES_STATE_LABELS,
} from '../../lib/labels/ticket-labels';

/*
 * Its own table rather than a `DataGrid`, for the category rows, but it opts into the same card
 * layout (`globals.css`): one set of cells, restyled as a ledger line in a narrow container, so a
 * status or a stock figure is never in the page twice. Widths are the table's own, not the
 * window's (doc 04, "Layout across devices").
 */
const WIDE_ONLY = 'hidden @expanded/grid:table-cell';

function priceOf({ kind, buyerPays }: TicketTypeView): string {
  if (kind === 'DONATION') {
    return 'Pay what you like';
  }

  return kind === 'FREE' ? 'Free' : formatMoney(buyerPays);
}

export type StateChipProps = { ticket: TicketTypeView };

function StateChip({ ticket }: StateChipProps) {
  return (
    <Chip color={TICKET_SALES_STATE_COLORS[ticket.salesState]} size="sm" variant="soft">
      {TICKET_SALES_STATE_LABELS[ticket.salesState]}
    </Chip>
  );
}

export type StockProps = { ticket: TicketTypeView };

/** `available` is the only stock figure that's true of one ticket when pools are shared. */
function Stock({ ticket: { stock, name } }: StockProps) {
  const { capacity, available } = stock;
  const used = capacity > 0 ? ((capacity - available) / capacity) * 100 : 0;

  return (
    <div
      aria-label={`${name}: ${formatCount(available)} of ${formatCount(capacity)} left`}
      className="flex min-w-32 flex-col gap-1"
      role="img"
    >
      <span className="text-sm tabular-nums">
        {formatCount(available)} <span className="text-muted">of {formatCount(capacity)}</span>
      </span>
      <div aria-hidden className="on-card-hidden h-1.5 overflow-hidden rounded-sm bg-default">
        <div className="h-full bg-accent" style={{ width: `${String(used)}%` }} />
      </div>
    </div>
  );
}

export type EventTicketsTableProps = {
  categories: CategoryView[];
  tickets: TicketTypeView[];
  /** Missing for a role that can't see orders, which hides the column. */
  soldByTicket: ReadonlyMap<string, number> | null;
};

export function EventTicketsTable({ categories, tickets, soldByTicket }: EventTicketsTableProps) {
  // A heading with nothing under it is only noise on an overview.
  const groups = categories
    .map((category) => ({
      category,
      items: tickets.filter(({ categoryId }) => categoryId === category.id),
    }))
    .filter(({ items }) => items.length > 0);
  const columnCount = soldByTicket ? 6 : 5;

  return (
    <TableRoot data-cards className="@container/grid">
      <TableScrollContainer>
        <TableContent aria-label="Tickets by category">
          <TableHeader>
            <TableColumn isRowHeader>Ticket</TableColumn>
            <TableColumn>Status</TableColumn>
            <TableColumn className="text-end">Buyers pay</TableColumn>
            <TableColumn className={`text-end ${WIDE_ONLY}`}>You receive</TableColumn>
            {soldByTicket && <TableColumn className="text-end">Sold</TableColumn>}
            <TableColumn>Left to sell</TableColumn>
          </TableHeader>
          <TableBody>
            {groups.flatMap(({ category, items }) => [
              <TableRow key={category.id}>
                <TableCell
                  className="bg-default/40 py-2 text-xs font-medium text-muted"
                  colSpan={columnCount}
                >
                  {category.name} · {items.length}
                </TableCell>
              </TableRow>,
              ...items.map((ticket) => (
                <TableRow key={ticket.id}>
                  <TableCell className="font-medium" data-card="title">
                    {ticket.name}
                  </TableCell>
                  <TableCell data-card="state">
                    <StateChip ticket={ticket} />
                  </TableCell>
                  <TableCell className="text-end tabular-nums" data-card="amount">
                    {priceOf(ticket)}
                  </TableCell>
                  <TableCell
                    className={`text-end tabular-nums text-muted ${WIDE_ONLY}`}
                    data-card="off"
                  >
                    {ticket.kind === 'PAID' ? formatMoney(ticket.organiserReceives) : '–'}
                  </TableCell>
                  {soldByTicket && (
                    <TableCell className="text-end tabular-nums" data-card="off">
                      {formatCount(soldByTicket.get(ticket.id) ?? 0)}
                    </TableCell>
                  )}
                  <TableCell data-card="meta">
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
