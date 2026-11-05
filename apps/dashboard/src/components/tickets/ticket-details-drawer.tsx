'use client';

import { Pencil } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  DrawerBody,
  DrawerCloseTrigger,
  DrawerFooter,
  DrawerHeader,
  DrawerHeading,
  Heading,
  Meter,
  Skeleton,
} from '@heroui/react';
import { attempt, ordersControllerTicketSales } from '@ticketpulse/api-client';
import {
  type CategoryView,
  type OptionGroupView,
  ORDER_STATUS_LABELS,
  type PoolView,
  type TicketSales,
  ticketSalesSchema,
} from '@ticketpulse/contracts';
import { formatCount, formatLongDate, formatMoney } from '@ticketpulse/i18n';
import type { Route } from 'next';
import NextLink from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';

import { browserApi } from '../../lib/browser/browser-api';
import {
  TICKET_ITEM_TYPE_LABELS,
  TICKET_KIND_LABELS,
  TICKET_SALES_STATE_COLORS,
  TICKET_SALES_STATE_LABELS,
  TICKET_VISIBILITY_LABELS,
} from '../../lib/labels/ticket-labels';
import type { BoardTicket } from '../../lib/ticket-timing';
import { ActionLink } from '../../shared/action-link';
import { Sparkline } from '../../shared/charts/sparkline';
import { Fact } from '../../shared/fact';
import { SideDrawer } from '../../shared/side-drawer';

/** Still loading, or the figures themselves, or null for a role that can't read sales. */
type SalesState = TicketSales | null | 'loading';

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

function Section({ title, action, children }: SectionProps) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Heading level={3} className="text-sm font-semibold">
          {title}
        </Heading>
        {action}
      </div>
      {children}
    </section>
  );
}

export type StockProps = { ticket: BoardTicket };

/** Stock is the tightest limit, which other tickets can share, so sold counts stay with orders. */
function Stock({ ticket: { name, stock, poolIds } }: StockProps) {
  const taken = stock.sold + stock.held;

  return (
    <div className="flex flex-col gap-1.5">
      <Meter
        aria-label={`${name}: ${formatCount(taken)} of ${formatCount(stock.capacity)} taken`}
        color={stock.available === 0 ? 'danger' : 'success'}
        maxValue={Math.max(stock.capacity, 1)}
        size="sm"
        value={taken}
      >
        <Meter.Track>
          <Meter.Fill />
        </Meter.Track>
      </Meter>
      <p className="text-sm text-muted tabular-nums">
        {formatCount(stock.available)} left of {formatCount(stock.capacity)}
        {poolIds.length > 0 && ', shared with other tickets'} · {formatCount(stock.held)} on hold
      </p>
    </div>
  );
}

export type SalesFiguresProps = { sales: SalesState; available: number };

function SalesFigures({ sales, available }: SalesFiguresProps) {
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
          <Figure label="Sold" value={formatCount(sales.sold)} />
          <Figure label="Orders" value={formatCount(sales.orderCount)} />
          <Figure label="Revenue" value={formatMoney(sales.revenue)} />
        </>
      )}
      <Figure label="Left to sell" value={formatCount(available)} />
    </div>
  );
}

export type RecentOrdersProps = {
  sales: TicketSales;
  eventSlug: string;
  timeZone: string;
};

function RecentOrders({ sales, eventSlug, timeZone }: RecentOrdersProps) {
  const ordersHref = `/events/${eventSlug}/orders` as Route;

  return (
    <Section action={<ActionLink href={ordersHref}>All orders</ActionLink>} title="Latest orders">
      {sales.recentOrders.length === 0 ? (
        <p className="text-sm text-muted">Nobody has bought this yet.</p>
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
                    {code} · {formatLongDate(paidAt, { timeZone })}
                    {status === 'PAID' ? '' : ` · ${ORDER_STATUS_LABELS[status]}`}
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

export type TicketDetailsDrawerProps = {
  organizationId: string;
  eventId: string;
  /** For links to the event's other pages. */
  eventSlug: string;
  timeZone: string;
  ticket: BoardTicket;
  category: CategoryView;
  tickets: readonly BoardTicket[];
  pools: readonly PoolView[];
  optionGroups: readonly OptionGroupView[];
  canEdit: boolean;
  onEdit: () => void;
  onClose: () => void;
};

/** What a ticket has done and how it's set up. Changing it is one step further, in the editor. */
export function TicketDetailsDrawer({
  organizationId,
  eventId,
  eventSlug,
  timeZone,
  ticket,
  category,
  tickets,
  pools,
  optionGroups,
  canEdit,
  onEdit,
  onClose,
}: TicketDetailsDrawerProps) {
  const [sales, setSales] = useState<SalesState>('loading');
  const { id: ticketTypeId, name, price, buyerPays, organiserReceives, stock } = ticket;

  useEffect(() => {
    let isCurrent = true;

    void attempt(() =>
      ordersControllerTicketSales({
        client: browserApi,
        path: { orgId: organizationId, eventId, ticketTypeId },
      }),
    ).then((result) => {
      if (isCurrent) {
        // The generated client types a plain nullable string as unknown.
        setSales(result.ok ? ticketSalesSchema.parse(result.data) : null);
      }
    });

    return () => {
      isCurrent = false;
    };
  }, [organizationId, eventId, ticketTypeId]);

  const poolNames = pools.filter(({ id }) => ticket.poolIds.includes(id)).map((pool) => pool.name);
  const optionNames = optionGroups
    .filter(({ id }) => ticket.optionGroupIds.includes(id))
    .map((option) => option.name);
  const releaseAfter = tickets.find(({ id }) => id === ticket.releaseAfterId)?.name;

  return (
    <SideDrawer label={name} width="md" onClose={onClose}>
      <DrawerCloseTrigger />
      <DrawerHeader className="gap-2">
        <DrawerHeading>{name}</DrawerHeading>
        <div className="flex flex-wrap items-center gap-1">
          <Chip color={TICKET_SALES_STATE_COLORS[ticket.salesState]} size="sm" variant="soft">
            {TICKET_SALES_STATE_LABELS[ticket.salesState]}
          </Chip>
          <Chip size="sm">{category.name}</Chip>
        </div>
      </DrawerHeader>
      <DrawerBody className="flex flex-col gap-6">
        <SalesFigures available={stock.available} sales={sales} />
        <Stock ticket={ticket} />

        {sales !== 'loading' && sales && (
          <Section title="Sold in the last 30 days">
            <div className="h-10 text-accent">
              <Sparkline values={sales.dailySold} />
            </div>
            <p className="text-sm text-muted">
              {sales.lastSoldAt
                ? `Last sold ${formatLongDate(sales.lastSoldAt, { timeZone })}`
                : 'No sales yet'}
            </p>
          </Section>
        )}

        <Section title="Price">
          <dl className="flex flex-col gap-2">
            <Fact layout="apart" label="How buyers pay">
              {TICKET_KIND_LABELS[ticket.kind]}
            </Fact>
            {ticket.kind !== 'FREE' && (
              <>
                <Fact layout="apart" label="Ticket price">
                  {formatMoney(price)}
                </Fact>
                <Fact layout="apart" label="Buyers pay">
                  {formatMoney(buyerPays)}
                </Fact>
                <Fact layout="apart" label="You receive">
                  {formatMoney(organiserReceives)}
                </Fact>
              </>
            )}
          </dl>
        </Section>

        <Section title="Details">
          <dl className="flex flex-col gap-2">
            <Fact layout="apart" label="Type">
              {TICKET_ITEM_TYPE_LABELS[ticket.itemType]}
            </Fact>
            <Fact layout="apart" label="Who can see it">
              {TICKET_VISIBILITY_LABELS[ticket.visibility]}
            </Fact>
            <Fact layout="apart" label="Per order">
              {ticket.minPerOrder} to {ticket.maxPerOrder}
            </Fact>
            {ticket.minimumAge !== null && (
              <Fact layout="apart" label="Minimum age">
                {ticket.minimumAge} and over
              </Fact>
            )}
            {ticket.saleMode === 'ADD_ON' && (
              <Fact layout="apart" label="Sold">
                Only with another ticket
              </Fact>
            )}
            {releaseAfter && (
              <Fact layout="apart" label="Release after">
                {releaseAfter}
              </Fact>
            )}
            {ticket.timing && (
              <Fact layout="apart" label="Sales">
                {ticket.timing}
              </Fact>
            )}
            {ticket.entry && (
              <Fact layout="apart" label="Entry">
                {ticket.entry}
              </Fact>
            )}
            {poolNames.length > 0 && (
              <Fact layout="apart" label="Shared capacity">
                {poolNames.join(', ')}
              </Fact>
            )}
            {optionNames.length > 0 && (
              <Fact layout="apart" label="Buyers are asked">
                {optionNames.join(', ')}
              </Fact>
            )}
          </dl>
        </Section>

        {sales !== 'loading' && sales && (
          <RecentOrders eventSlug={eventSlug} sales={sales} timeZone={timeZone} />
        )}
      </DrawerBody>
      {canEdit && (
        <DrawerFooter>
          <Button fullWidth onPress={onEdit}>
            <Pencil aria-hidden />
            Edit ticket
          </Button>
        </DrawerFooter>
      )}
    </SideDrawer>
  );
}
