'use client';

import { Pencil } from '@gravity-ui/icons';
import {
  Button,
  Chip,
  Paragraph,
  SheetBody,
  SheetFooter,
  SheetHeader,
  SheetHeading,
} from '@heroui/react';
import { ordersControllerTicketSalesOptions } from '@mela/api-client/query';
import {
  type CategoryView,
  type OptionGroupView,
  type PoolView,
  ticketSalesSchema,
} from '@mela/contracts';
import { formatLongDate, formatMoney } from '@mela/i18n';
import { SheetPanel } from '@mela/ui';
import { useQuery } from '@tanstack/react-query';

import { browserApi } from '../../lib/browser/browser-api';
import {
  TICKET_ITEM_TYPE_LABELS,
  TICKET_KIND_LABELS,
  TICKET_SALES_STATE_COLORS,
  TICKET_SALES_STATE_LABELS,
  TICKET_VISIBILITY_LABELS,
} from '../../lib/labels/ticket-labels';
import type { BoardTicket } from '../../lib/ticket-timing';
import { Sparkline } from '../../shared/charts/sparkline';
import { Fact } from '../../shared/fact';

import {
  RecentOrders,
  SalesFigures,
  Section,
  Stock,
  type SalesState,
} from './ticket-details-parts';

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
  const { id: ticketTypeId, name, price, buyerPays, organiserReceives, stock } = ticket;
  /** Null for a role the route refuses, which is the one case the figures simply don't show. */
  const figures = useQuery(
    ordersControllerTicketSalesOptions({
      client: browserApi,
      path: { orgId: organizationId, eventId, ticketTypeId },
    }),
  );
  const sales: SalesState = figures.isPending
    ? 'loading'
    : figures.data === undefined
      ? null
      : ticketSalesSchema.parse(figures.data);

  const poolNames = pools.filter(({ id }) => ticket.poolIds.includes(id)).map((pool) => pool.name);
  const optionNames = optionGroups
    .filter(({ id }) => ticket.optionGroupIds.includes(id))
    .map((option) => option.name);
  const releaseAfter = tickets.find(({ id }) => id === ticket.releaseAfterId)?.name;

  return (
    <SheetPanel label={name} width="md" onClose={onClose}>
      <SheetHeader className="gap-2">
        <SheetHeading>{name}</SheetHeading>
        <div className="flex flex-wrap items-center gap-1">
          <Chip color={TICKET_SALES_STATE_COLORS[ticket.salesState]} size="sm" variant="soft">
            {TICKET_SALES_STATE_LABELS[ticket.salesState]}
          </Chip>
          <Chip size="sm">{category.name}</Chip>
        </div>
      </SheetHeader>
      <SheetBody className="flex flex-col gap-6">
        <SalesFigures available={stock.available} sales={sales} />
        <Stock ticket={ticket} />

        {sales !== 'loading' && sales && (
          <Section title="Sold in the last 30 days">
            <div className="h-10 text-accent">
              <Sparkline values={sales.dailySold} />
            </div>
            <Paragraph size="sm" className="text-muted">
              {sales.lastSoldAt
                ? `Last sold ${formatLongDate(sales.lastSoldAt, { timeZone })}`
                : 'No sales yet'}
            </Paragraph>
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
                <Fact isTotal layout="apart" label="You receive">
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
      </SheetBody>
      {canEdit && (
        <SheetFooter>
          <Button fullWidth onPress={onEdit}>
            <Pencil aria-hidden />
            Edit ticket
          </Button>
        </SheetFooter>
      )}
    </SheetPanel>
  );
}
