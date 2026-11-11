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
import { useTranslations } from 'next-intl';

import { TICKET_SALES_STATE_COLORS } from '../../lib/labels/ticket-labels';

/*
 * Its own table rather than a `DataGrid`, for the category rows, but it opts into the same card
 * layout (`globals.css`): one set of cells, restyled as a ledger line in a narrow container, so a
 * status or a stock figure is never in the page twice. Widths are the table's own, not the
 * window's (doc 04, "Layout across devices").
 */
const WIDE_ONLY = 'hidden @expanded/grid:table-cell';

type TableWords = ReturnType<typeof useTranslations<'eventDetail.table'>>;

function priceOf({ kind, buyerPays }: TicketTypeView, t: TableWords): string {
  if (kind === 'DONATION') {
    return t('payWhatYouLike');
  }

  return kind === 'FREE' ? t('free') : formatMoney(buyerPays);
}

export type StateChipProps = { ticket: TicketTypeView };

function StateChip({ ticket }: StateChipProps) {
  const labels = useTranslations('ticketLabels');

  return (
    <Chip color={TICKET_SALES_STATE_COLORS[ticket.salesState]} size="sm" variant="soft">
      {labels(`salesState.${ticket.salesState}`)}
    </Chip>
  );
}

export type StockProps = { ticket: TicketTypeView };

/** `available` is the only stock figure that's true of one ticket when pools are shared. */
function Stock({ ticket: { stock, name } }: StockProps) {
  const { capacity, available } = stock;
  const used = capacity > 0 ? ((capacity - available) / capacity) * 100 : 0;
  const t = useTranslations('eventDetail.table');

  return (
    <div
      aria-label={t('stockLabel', { name, available, capacity })}
      className="flex min-w-32 flex-col gap-1"
      role="img"
    >
      <span className="text-sm tabular-nums">
        {t.rich('stock', {
          available: formatCount(available),
          capacity: formatCount(capacity),
          muted: (words) => <span className="text-muted">{words}</span>,
        })}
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
  const t = useTranslations('eventDetail.table');

  return (
    <TableRoot data-cards className="@container/grid">
      <TableScrollContainer>
        <TableContent aria-label={t('label')}>
          <TableHeader>
            <TableColumn isRowHeader>{t('ticket')}</TableColumn>
            <TableColumn>{t('status')}</TableColumn>
            <TableColumn className="text-end">{t('buyersPay')}</TableColumn>
            <TableColumn className={`text-end ${WIDE_ONLY}`}>{t('youReceive')}</TableColumn>
            {soldByTicket && <TableColumn className="text-end">{t('sold')}</TableColumn>}
            <TableColumn>{t('leftToSell')}</TableColumn>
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
                    {priceOf(ticket, t)}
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
