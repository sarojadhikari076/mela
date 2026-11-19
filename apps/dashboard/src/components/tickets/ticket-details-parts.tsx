'use client';

import { Heading, Meter, Paragraph, Skeleton } from '@heroui/react';
import type { TicketSales } from '@mela/contracts';
import { formatCount, formatLongDateIn, formatMoney } from '@mela/i18n';
import type { Route } from 'next';
import NextLink from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode } from 'react';

import type { BoardTicket } from '../../lib/ticket-timing';
import { ActionLink } from '../../shared/action-link';

/** Still loading, or the figures themselves, or null for a role that can't read sales. */
export type SalesState = TicketSales | null | 'loading';

export type FigureProps = { label: string; value: ReactNode };

function Figure({ label, value }: FigureProps) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg bg-default/50 p-3">
      <span className="text-xs text-muted">{label}</span>
      <span className="text-lg font-semibold tabular-nums">{value}</span>
    </div>
  );
}

export type SectionProps = {
  title: string;
  action?: ReactNode;
  children: ReactNode;
};

export function Section({ title, action, children }: SectionProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      {/* One wrapping row: the action moves under the title only when they don't fit (905). */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <Heading level={3} className="min-w-0 grow basis-40 text-sm font-semibold">
          {title}
        </Heading>
        <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2 empty:hidden">
          {action}
        </div>
      </div>
      {children}
    </section>
  );
}

export type StockProps = { ticket: BoardTicket };

/** Stock is the tightest limit, which other tickets can share, so sold counts stay with orders. */
export function Stock({ ticket: { name, stock, poolIds } }: StockProps) {
  const taken = stock.sold + stock.held;
  const t = useTranslations('ticketDrawer.details');

  return (
    <div className="flex flex-col gap-1.5">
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
        {t('stock', {
          available: stock.available,
          capacity: stock.capacity,
          shared: poolIds.length > 0 ? 'yes' : 'no',
          held: stock.held,
        })}
      </Paragraph>
    </div>
  );
}

export type SalesFiguresProps = { sales: SalesState; available: number };

export function SalesFigures({ sales, available }: SalesFiguresProps) {
  const t = useTranslations('ticketDrawer.details.figures');

  if (sales === 'loading') {
    return (
      <div className="grid grid-cols-2 gap-2" data-testid="ticket-sales-loading">
        {['sold', 'orders', 'revenue', 'left'].map((figure) => (
          <Skeleton key={figure} className="h-[4.25rem] rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {sales && (
        <>
          <Figure label={t('sold')} value={formatCount(sales.sold)} />
          <Figure label={t('orders')} value={formatCount(sales.orderCount)} />
          <Figure label={t('revenue')} value={formatMoney(sales.revenue)} />
        </>
      )}
      <Figure label={t('left')} value={formatCount(available)} />
    </div>
  );
}

export type RecentOrdersProps = {
  sales: TicketSales;
  eventSlug: string;
  timeZone: string;
};

export function RecentOrders({ sales, eventSlug, timeZone }: RecentOrdersProps) {
  const ordersHref = `/events/${eventSlug}/orders` as Route;
  const t = useTranslations('ticketDrawer.details');
  const language = useLocale();

  return (
    <Section
      action={<ActionLink href={ordersHref}>{t('allOrders')}</ActionLink>}
      title={t('latestOrders')}
    >
      {sales.recentOrders.length === 0 ? (
        <Paragraph size="sm" className="text-muted">
          {t('nobody')}
        </Paragraph>
      ) : (
        <ul className="flex flex-col divide-y divide-separator">
          {sales.recentOrders.map(({ id, code, buyerName, quantity, status, paidAt }) => (
            <li key={id}>
              <NextLink
                className="flex items-center justify-between gap-4 py-2 outline-none hover:underline focus-visible:underline"
                href={`/orders?order=${id}` as Route}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{buyerName}</span>
                  <span className="text-xs text-muted">
                    {code} · {formatLongDateIn(paidAt, { timeZone, language })}
                    {status === 'PAID' ? '' : ` · ${t(`orderStatus.${status}`)}`}
                  </span>
                </span>
                <span className="shrink-0 text-sm text-muted tabular-nums">× {quantity}</span>
              </NextLink>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
