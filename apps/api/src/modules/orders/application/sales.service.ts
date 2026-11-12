import {
  CHARGE_KINDS,
  DEFAULT_TIMEZONE,
  isUuid,
  minorToDecimal,
  moneySchema,
  reportCurrency,
  TICKET_SALES_DAYS,
  toCurrencyCode,
} from '@mela/contracts';
import type {
  AudienceList,
  Charge,
  CurrencyCode,
  EventSalesList,
  ListAudienceQuery,
  SalesQuery,
  SalesSummary,
  SalesTrend,
  SalesTrendQuery,
  TicketSales,
} from '@mela/contracts';
import { inCurrency, messagePriceFor, type Money } from '@mela/pricing';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toCsv } from '#core/http/csv.js';
import { toPage } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { MessagesRepository, type MessageTotals } from '../../messaging/index.js';
import { OrganizationsService } from '../../organizations/index.js';
import { OrderNotFoundError } from '../domain/order-errors.js';
import { addDays, eachDay, localDate } from '../domain/sales-calendar.js';
import { SalesReaderRepository } from '../infrastructure/sales-reader.repository.js';

/** The currency a set of figures is in, and every currency the scope has sold in (decision 431). */
type CurrencyChoice = { currency: CurrencyCode; currencies: CurrencyCode[] };

type PricedEvent = { currency: string };

/** A buyer's spending, one amount per currency, as the audience query builds it. */
const SPENT = moneySchema.array();

type DayFigures = { orders: number; items: number; gross: bigint; net: bigint };

function totalOf(days: readonly DayFigures[], money: (amountMinor: bigint) => Money<CurrencyCode>) {
  return {
    orders: days.reduce((total, { orders }) => total + orders, 0),
    items: days.reduce((total, { items }) => total + items, 0),
    gross: money(days.reduce((total, { gross }) => total + gross, 0n)),
  };
}

/** One channel's messages as a charge on the organiser, priced as it was when each was sent. */
function toCharge(totals: MessageTotals, currency: CurrencyCode): Charge {
  const money = inCurrency(currency);
  const unitPrice = messagePriceFor(currency, totals.channel);

  return {
    kind: z.enum(CHARGE_KINDS).parse(totals.channel),
    sent: totals.sent,
    failed: totals.failed,
    units: totals.segments,
    unitPrice: unitPrice === null ? null : money(unitPrice),
    total: money(totals.chargeMinor),
  };
}

/**
 * What Home, an event's overview and Finance show: takings, our fee, what the organiser receives,
 * and the same figures over time. Doc 04: only totals that are true, so every one of these reads
 * orders rather than stock, and a refund comes off as it happens. One event's figures are in its
 * own currency (decision 430); an organisation's are in one currency at a time (decision 431).
 *
 * Separate from `OrdersService`, which answers about particular orders and the people on them.
 * These two share a repository and nothing else.
 */
@Injectable()
export class SalesService {
  constructor(
    private readonly orders: SalesReaderRepository,
    private readonly events: EventsService,
    private readonly organizations: OrganizationsService,
    private readonly audit: AuditLog,
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContext,
    private readonly messages: MessagesRepository,
    private readonly clock: Clock,
  ) {}

  async eventSales(eventId: string): Promise<SalesSummary> {
    const choice = this.ownCurrency(await this.events.find(eventId));
    const [sales, messages] = await Promise.all([
      this.sales(eventId, choice),
      this.messages.totalsFor(eventId),
    ]);

    return { ...sales, charges: messages.map((totals) => toCharge(totals, choice.currency)) };
  }

  async organizationSales({ currency }: SalesQuery): Promise<SalesSummary> {
    return this.sales(null, await this.chooseCurrency(currency));
  }

  /** Doc 04: only totals that are true, so this reads orders and never stock. */
  private async sales(eventId: string | null, choice: CurrencyChoice): Promise<SalesSummary> {
    const money = inCurrency(choice.currency);
    const { totals, tickets } = await this.orders.sales(eventId, choice.currency);
    const gross = (totals._sum.totalMinor ?? 0) - (totals._sum.refundedMinor ?? 0);
    const platformFee =
      (totals._sum.platformFeeMinor ?? 0) - (totals._sum.platformFeeRefundedMinor ?? 0);

    return {
      ...choice,
      charges: [],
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
    const event = await this.events.find(eventId);

    return this.trend(eventId, event.timezone, query, this.ownCurrency(event));
  }

  /** A day across an organisation is the UK's. */
  async organizationTrend(query: SalesTrendQuery): Promise<SalesTrend> {
    return this.trend(null, DEFAULT_TIMEZONE, query, await this.chooseCurrency(query.currency));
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
  private async trend(
    eventId: string | null,
    timeZone: string,
    { days }: SalesTrendQuery,
    choice: CurrencyChoice,
  ): Promise<SalesTrend> {
    const { currency } = choice;
    const money = inCurrency(currency);
    const today = localDate(this.clock.now(), timeZone);
    const from = days === undefined ? null : addDays(today, 1 - days);
    const rows = await this.orders.days(eventId, timeZone, from, null, currency);
    const previous =
      days === undefined || from === null
        ? null
        : totalOf(
            await this.orders.days(
              eventId,
              timeZone,
              addDays(from, -days),
              addDays(from, -1),
              currency,
            ),
            money,
          );
    const byDay = new Map(rows.map((row) => [row.day, row]));
    const first = from ?? rows[0]?.day ?? today;

    return {
      ...choice,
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
    const { currency: main } = await this.chooseCurrency(undefined);
    const { rows, total } = await this.orders.audience(query, main);

    return toPage(
      rows.map(({ email, phone, name, orders, items, spent, lastOrderAt }) => ({
        email,
        phone,
        name,
        orders,
        items,
        spent: SPENT.parse(spent),
        lastOrderAt: lastOrderAt.toISOString(),
      })),
      total,
      query,
    );
  }

  /** One event's figures: in its own currency, which is the only one it can sell in. */
  private ownCurrency({ currency }: PricedEvent): CurrencyChoice {
    const code = toCurrencyCode(currency);

    return { currency: code, currencies: [code] };
  }

  /**
   * Decision 431: the currency asked for, else the one with the most orders. Before anything is
   * sold, the organisation's own (decision 435), so a new rupee organiser starts at Rs 0.00. Read
   * only then, so the usual answer costs nothing more.
   */
  private async chooseCurrency(asked: CurrencyCode | undefined): Promise<CurrencyChoice> {
    const currencies = (await this.orders.currencies()).map(toCurrencyCode);
    const isNothingSold = asked === undefined && currencies.length === 0;
    const own = isNothingSold ? (await this.organizations.current()).currency : undefined;

    return { currency: reportCurrency(asked, currencies, own), currencies };
  }
}
