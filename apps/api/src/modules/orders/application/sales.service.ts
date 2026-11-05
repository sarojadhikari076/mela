import { Injectable } from '@nestjs/common';
import {
  DEFAULT_TIMEZONE,
  isUuid,
  SUPPORTED_CURRENCIES,
  TICKET_SALES_DAYS,
} from '@ticketpulse/contracts';
import type {
  AudienceList,
  EventSalesList,
  ListAudienceQuery,
  SalesSummary,
  SalesTrend,
  SalesTrendQuery,
  TicketSales,
} from '@ticketpulse/contracts';
import { inCurrency } from '@ticketpulse/pricing';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toCsv } from '#core/http/csv.js';
import { toPage } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { OrderNotFoundError } from '../domain/order-errors.js';
import { addDays, eachDay, localDate } from '../domain/sales-calendar.js';
import { OrdersReaderRepository } from '../infrastructure/orders-reader.repository.js';

const CURRENCY = SUPPORTED_CURRENCIES[0];
const MINOR_UNITS = 100;

/** One currency for now, so summing across orders is safe. See doc 16 before adding another. */
const money = inCurrency(CURRENCY);

type DayFigures = { orders: number; items: number; gross: bigint; net: bigint };

function totalOf(days: readonly DayFigures[]) {
  return {
    orders: days.reduce((total, { orders }) => total + orders, 0),
    items: days.reduce((total, { items }) => total + items, 0),
    gross: money(days.reduce((total, { gross }) => total + gross, 0n)),
  };
}

/**
 * What Home, an event's overview and Finance show: takings, our fee, what the organiser receives,
 * and the same figures over time. Doc 04: only totals that are true, so every one of these reads
 * orders rather than stock, and a refund comes off as it happens.
 *
 * Separate from `OrdersService`, which answers about particular orders and the people on them.
 * These two share a repository and nothing else.
 */
@Injectable()
export class SalesService {
  constructor(
    private readonly orders: OrdersReaderRepository,
    private readonly events: EventsService,
    private readonly audit: AuditLog,
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async eventSales(eventId: string): Promise<SalesSummary> {
    await this.events.find(eventId);

    return this.sales(eventId);
  }

  /** Doc 04: only totals that are true, so this reads orders and never stock. */
  async sales(eventId: string | null): Promise<SalesSummary> {
    const { totals, tickets } = await this.orders.sales(eventId);
    const gross = (totals._sum.totalMinor ?? 0) - (totals._sum.refundedMinor ?? 0);
    const platformFee =
      (totals._sum.platformFeeMinor ?? 0) - (totals._sum.platformFeeRefundedMinor ?? 0);

    return {
      orderCount: totals._count._all,
      itemCount: tickets.reduce((total, { sold }) => total + sold, 0),
      gross: money(gross),
      organiserReceives: money(gross - platformFee),
      byTicket: tickets.map(({ ticketTypeId, name, sold, revenue }) => ({
        ticketTypeId,
        name,
        sold,
        revenue: money(revenue),
      })),
    };
  }

  async eventTrend(eventId: string, query: SalesTrendQuery): Promise<SalesTrend> {
    const { timezone } = await this.events.find(eventId);

    return this.trend(eventId, timezone, query);
  }

  async ticketSales(eventId: string, ticketTypeId: string): Promise<TicketSales> {
    if (!isUuid(ticketTypeId)) {
      throw new OrderNotFoundError();
    }

    const { timezone } = await this.events.find(eventId);
    const today = localDate(this.clock.now(), timezone);
    const from = addDays(today, 1 - TICKET_SALES_DAYS);
    const { totals, days, recent } = await this.orders.ticketSales(
      eventId,
      ticketTypeId,
      timezone,
      from,
    );
    const soldOn = new Map(days.map(({ day, sold }) => [day, sold]));

    return {
      ticketTypeId,
      orderCount: totals.orders,
      sold: totals.sold,
      revenue: money(totals.revenue),
      lastSoldAt: totals.lastSoldAt?.toISOString() ?? null,
      dailySold: eachDay(from, today).map((day) => soldOn.get(day) ?? 0),
      recentOrders: recent.map(({ firstName, lastName, paidAt, ...order }) => ({
        ...order,
        buyerName: `${firstName} ${lastName}`,
        paidAt: paidAt.toISOString(),
      })),
    };
  }

  /** A day means the event's own calendar day, or the UK's across an organisation. */
  async trend(
    eventId: string | null,
    timeZone: string = DEFAULT_TIMEZONE,
    { days }: SalesTrendQuery = {},
  ): Promise<SalesTrend> {
    const today = localDate(this.clock.now(), timeZone);
    const from = days === undefined ? null : addDays(today, 1 - days);
    const rows = await this.orders.days(eventId, timeZone, from, null);
    const previous =
      days === undefined || from === null
        ? null
        : totalOf(
            await this.orders.days(eventId, timeZone, addDays(from, -days), addDays(from, -1)),
          );
    const byDay = new Map(rows.map((row) => [row.day, row]));
    const first = from ?? rows[0]?.day ?? today;

    return {
      points: eachDay(first, today).map((date) => {
        const { orders = 0, items = 0, gross = 0n, net = 0n } = byDay.get(date) ?? {};

        return {
          date,
          orders,
          items,
          gross: money(gross),
          organiserReceives: money(net),
        };
      }),
      totals: totalOf(rows),
      previous,
    };
  }

  async salesByEvent(): Promise<EventSalesList> {
    const rows = await this.orders.byEvent();

    return {
      items: rows.map(({ eventId, orders, items, gross, net }) => ({
        eventId,
        orders,
        items,
        gross: money(gross),
        organiserReceives: money(net),
      })),
    };
  }

  /** For an accountant: what each event took, what the organiser receives, and our fee. */
  async exportSalesByEvent(): Promise<string> {
    const rows = await this.orders.byEventWithNames();
    const pounds = (minor: bigint) => (Number(minor) / MINOR_UNITS).toFixed(2);
    const csv = toCsv([
      [
        'Event',
        'Orders',
        'Items sold',
        'Buyers paid',
        'You receive',
        'TicketPulse fee',
        'Currency',
      ],
      ...rows.map(({ name, orders, items, gross, net }) => [
        name,
        orders,
        items,
        pounds(gross),
        pounds(net),
        pounds(gross - net),
        CURRENCY,
      ]),
    ]);

    await this.audit.recordExport(this.prisma, {
      organizationId: this.tenant.organizationId,
      kind: 'sales',
      scopeId: this.tenant.organizationId,
      scopeLabel: 'every event',
      rows: rows.length,
    });

    return csv;
  }

  async audience(query: ListAudienceQuery): Promise<AudienceList> {
    const { rows, total } = await this.orders.audience(query);

    return toPage(
      rows.map(({ email, name, orders, items, spent, lastOrderAt }) => ({
        email,
        name,
        orders,
        items,
        spent: money(spent),
        lastOrderAt: lastOrderAt.toISOString(),
      })),
      total,
      query,
    );
  }
}
