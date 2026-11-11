import {
  DEFAULT_CURRENCY,
  DEFAULT_TIMEZONE,
  isUuid,
  minorToDecimal,
  TICKET_SALES_DAYS,
  toCurrencyCode,
} from '@mela/contracts';
import type {
  AudienceList,
  CurrencyCode,
  EventSalesList,
  ListAudienceQuery,
  SalesSummary,
  SalesTrend,
  SalesTrendQuery,
  TicketSales,
} from '@mela/contracts';
import { inCurrency, type Money } from '@mela/pricing';
import { Injectable } from '@nestjs/common';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toCsv } from '#core/http/csv.js';
import { toPage } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { OrderNotFoundError } from '../domain/order-errors.js';
import { addDays, eachDay, localDate } from '../domain/sales-calendar.js';
import { SalesReaderRepository } from '../infrastructure/sales-reader.repository.js';

/**
 * An organisation's figures add every event together, which is one currency until an organiser can
 * choose another (doc 12, Phase N). One event's figures are always in its own (decision 430).
 */
const ORGANIZATION_CURRENCY = DEFAULT_CURRENCY;

type DayFigures = { orders: number; items: number; gross: bigint; net: bigint };

function totalOf(days: readonly DayFigures[], money: (amountMinor: bigint) => Money<CurrencyCode>) {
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
    private readonly orders: SalesReaderRepository,
    private readonly events: EventsService,
    private readonly audit: AuditLog,
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
  ) {}

  async eventSales(eventId: string): Promise<SalesSummary> {
    const { currency } = await this.events.find(eventId);

    return this.sales(eventId, currency);
  }

  /** Doc 04: only totals that are true, so this reads orders and never stock. */
  async sales(
    eventId: string | null,
    currency: string = ORGANIZATION_CURRENCY,
  ): Promise<SalesSummary> {
    const money = inCurrency(toCurrencyCode(currency));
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
    const { timezone, currency } = await this.events.find(eventId);

    return this.trend(eventId, timezone, query, currency);
  }

  async ticketSales(eventId: string, ticketTypeId: string): Promise<TicketSales> {
    if (!isUuid(ticketTypeId)) {
      throw new OrderNotFoundError();
    }

    const { timezone, currency } = await this.events.find(eventId);
    const money = inCurrency(toCurrencyCode(currency));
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
    currency: string = ORGANIZATION_CURRENCY,
  ): Promise<SalesTrend> {
    const money = inCurrency(toCurrencyCode(currency));
    const today = localDate(this.clock.now(), timeZone);
    const from = days === undefined ? null : addDays(today, 1 - days);
    const rows = await this.orders.days(eventId, timeZone, from, null);
    const previous =
      days === undefined || from === null
        ? null
        : totalOf(
            await this.orders.days(eventId, timeZone, addDays(from, -days), addDays(from, -1)),
            money,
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
      totals: totalOf(rows, money),
      previous,
    };
  }

  async salesByEvent(): Promise<EventSalesList> {
    const rows = await this.orders.byEvent();

    return {
      items: rows.map(({ eventId, currency, orders, items, gross, net }) => {
        const money = inCurrency(toCurrencyCode(currency));

        return {
          eventId,
          orders,
          items,
          gross: money(gross),
          organiserReceives: money(net),
        };
      }),
    };
  }

  /** For an accountant: what each event took, what the organiser receives, and our fee. */
  async exportSalesByEvent(): Promise<string> {
    const rows = await this.orders.byEventWithNames();
    const csv = toCsv([
      ['Event', 'Orders', 'Items sold', 'Buyers paid', 'You receive', 'Mela fee', 'Currency'],
      ...rows.map(({ name, currency, orders, items, gross, net }) => [
        name,
        orders,
        items,
        minorToDecimal(gross),
        minorToDecimal(net),
        minorToDecimal(gross - net),
        currency,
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
    const money = inCurrency(ORGANIZATION_CURRENCY);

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
