import { Injectable } from '@nestjs/common';
import {
  DEFAULT_TIMEZONE,
  isUuid,
  SUPPORTED_CURRENCIES,
  TICKET_SALES_DAYS,
} from '@ticketpulse/contracts';
import type {
  AttendeeList,
  AudienceList,
  EventSalesList,
  ExportOrdersQuery,
  ListAttendeesQuery,
  ListAudienceQuery,
  ListOrdersQuery,
  ListOrganizationOrdersQuery,
  OrderDetail,
  OrderList,
  OrderSummary,
  SalesSummary,
  SalesTrend,
  SalesTrendQuery,
  SensitiveAnswers,
  TicketSales,
} from '@ticketpulse/contracts';
import { z } from 'zod';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { toCsv } from '../../../core/http/csv.js';
import { toPage } from '../../../core/http/pagination.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import { OrderNotFoundError } from '../domain/order-errors.js';
import { toOrderEvent } from '../domain/order-event-view.js';
import { toRefundView } from '../domain/refund-view.js';
import { addDays, eachDay, localDate } from '../domain/sales-calendar.js';
import { OrdersReaderRepository } from '../infrastructure/orders-reader.repository.js';

type SummaryRow = {
  id: string;
  code: string;
  status: OrderSummary['status'];
  firstName: string;
  lastName: string;
  email: string;
  totalMinor: number;
  currency: string;
  paidAt: Date;
  eventId: string;
  event: { name: string };
  items: { quantity: number }[];
};

const CURRENCY = SUPPORTED_CURRENCIES[0];
const MINOR_UNITS = 100;
const currencySchema = z.enum(SUPPORTED_CURRENCIES);
const addOnRefundsSchema = z.array(z.object({ orderItemId: z.uuid(), quantity: z.number().int() }));

/** One currency for now, so summing across orders is safe. See doc 16 before adding another. */
const money = (amountMinor: number | bigint) => ({
  amountMinor: Number(amountMinor),
  currency: CURRENCY,
});

function toSummary(row: SummaryRow): OrderSummary {
  const { id, code, status, firstName, lastName, email, totalMinor, paidAt, items } = row;

  return {
    id,
    code,
    status,
    buyerName: `${firstName} ${lastName}`,
    email,
    itemCount: items.reduce((total, { quantity }) => total + quantity, 0),
    total: { amountMinor: totalMinor, currency: currencySchema.parse(row.currency) },
    paidAt: paidAt.toISOString(),
    eventId: row.eventId,
    eventName: row.event.name,
  };
}

type ToAnswerArgs = { question: string; answer: string };

const toAnswer = ({ question, answer }: ToAnswerArgs) => ({
  question,
  answer,
});

type DayFigures = { orders: number; items: number; gross: bigint; net: bigint };

function totalOf(days: readonly DayFigures[]) {
  return {
    orders: days.reduce((total, { orders }) => total + orders, 0),
    items: days.reduce((total, { items }) => total + items, 0),
    gross: money(days.reduce((total, { gross }) => total + gross, 0n)),
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly orders: OrdersReaderRepository,
    private readonly events: EventsService,
    private readonly clock: Clock,
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
  ) {}

  /** The event's name, or the organisation's for a download across every event. */
  private async exportScope(eventId: string | undefined) {
    const { organizationId } = this.tenant;

    return eventId
      ? { scopeId: eventId, scopeLabel: (await this.events.find(eventId)).name }
      : { scopeId: organizationId, scopeLabel: 'every event' };
  }

  async list(eventId: string, query: ListOrdersQuery): Promise<OrderList> {
    await this.events.find(eventId);

    return this.listAcrossEvents({ ...query, eventId });
  }

  async listAcrossEvents(query: ListOrganizationOrdersQuery): Promise<OrderList> {
    const { rows, total } = await this.orders.list(query);

    return toPage(rows.map(toSummary), total, query);
  }

  /** Health-related answers are never in a download. See doc 09. */
  async exportCsv(query: ExportOrdersQuery): Promise<string> {
    const scope = await this.exportScope(query.eventId);
    const rows = await this.orders.listForExport(query);
    const csv = toCsv([
      [
        'Order',
        'Status',
        'Paid',
        'Buyer',
        'Email',
        'Phone',
        'Event',
        'Items',
        'Total',
        'Refunded',
        'Promo code',
      ],
      ...rows.map((row) => {
        const { code, status, firstName, lastName, email, phone, totalMinor } = row;

        return [
          code,
          status,
          row.paidAt.toISOString(),
          `${firstName} ${lastName}`,
          email,
          phone,
          row.event.name,
          row.items.reduce((total, { quantity }) => total + quantity, 0),
          (totalMinor / MINOR_UNITS).toFixed(2),
          (row.refundedMinor / MINOR_UNITS).toFixed(2),
          row.promoCode ?? '',
        ];
      }),
    ]);

    await this.audit.recordExport(this.prisma, {
      organizationId: this.tenant.organizationId,
      kind: 'orders',
      ...scope,
      rows: rows.length,
    });

    return csv;
  }

  async attendees(eventId: string, query: ListAttendeesQuery): Promise<AttendeeList> {
    await this.events.find(eventId);

    const { rows, total } = await this.orders.attendees(eventId, query);

    return toPage(
      rows.map(({ id, name, manualCode, status, orderId, order, ...attendee }) => ({
        id,
        ticketName: name,
        manualCode,
        status,
        holderName: attendee.attendeeName || `${order.firstName} ${order.lastName}`,
        buyerName: `${order.firstName} ${order.lastName}`,
        email: attendee.attendeeEmail || order.email,
        orderId,
        orderCode: order.code,
        isGuest: order.kind === 'GUEST',
      })),
      total,
      query,
    );
  }

  async exportAttendees(eventId: string): Promise<string> {
    const scope = await this.exportScope(eventId);
    const rows = await this.orders.attendeesForExport(eventId);
    const csv = toCsv([
      ['Name', 'Email', 'Buyer', 'Ticket', 'Door code', 'Status', 'Order'],
      ...rows.map(({ name, manualCode, status, order, attendeeName, attendeeEmail }) => [
        attendeeName || `${order.firstName} ${order.lastName}`,
        attendeeEmail || order.email,
        `${order.firstName} ${order.lastName}`,
        name,
        manualCode,
        status,
        order.code,
      ]),
    ]);

    await this.audit.recordExport(this.prisma, {
      organizationId: this.tenant.organizationId,
      kind: 'attendees',
      ...scope,
      rows: rows.length,
    });

    return csv;
  }

  async sensitiveAnswers(orderId: string): Promise<SensitiveAnswers> {
    await this.find(orderId);

    const answers = await this.orders.sensitiveAnswers(orderId);

    return {
      items: answers.map((answer) => ({ ...toAnswer(answer), orderItemId: answer.orderItemId })),
    };
  }

  async find(id: string): Promise<OrderDetail> {
    const order = isUuid(id) ? await this.orders.find(id) : null;

    if (!order) {
      throw new OrderNotFoundError();
    }

    const { refunds, refundedMinor, platformFeeRefundedMinor } = order;
    const pending = refunds.filter(({ status }) => status === 'PENDING');
    const refunding = new Set(pending.flatMap(({ ticketIds }) => ticketIds));
    const pendingItems = pending.flatMap(({ items }) => addOnRefundsSchema.parse(items));
    const pendingMinor = pending.reduce((total, { amountMinor }) => total + amountMinor, 0);

    return {
      ...toSummary(order),
      kind: order.kind,
      version: order.version,
      timezone: order.event.timezone,
      subtotal: money(order.subtotalMinor),
      discount: money(order.discountMinor),
      promoCode: order.promoCode,
      bookingFee: money(order.buyerFeeMinor),
      platformFee: money(order.platformFeeMinor - platformFeeRefundedMinor),
      vat: money(order.vatMinor),
      organiserReceives: money(
        order.totalMinor - refundedMinor - order.platformFeeMinor + platformFeeRefundedMinor,
      ),
      refunded: money(refundedMinor),
      refundable: money(
        ['PAID', 'PARTIALLY_REFUNDED'].includes(order.status) && order.paymentIntentId
          ? order.totalMinor - refundedMinor - pendingMinor
          : 0,
      ),
      refunds: refunds.map(toRefundView),
      timeline: order.timeline.map(toOrderEvent),
      feeMode: order.feeMode,
      phone: order.phone,
      addressFields: {
        addressLine1: order.addressLine1,
        addressLine2: order.addressLine2,
        city: order.city,
        postcode: order.postcode,
        country: order.country,
      },
      address: [
        order.addressLine1,
        order.addressLine2,
        `${order.city} ${order.postcode}`.trim(),
        order.country,
      ].filter((line) => line !== ''),
      isEmailed: order.emailSentAt !== null,
      paymentIntentId: order.paymentIntentId,
      items: order.items.map(({ id: itemId, nameSnapshot, choiceNames, quantity, ...item }) => ({
        id: itemId,
        name: nameSnapshot,
        choices: choiceNames,
        answers: order.answers.filter(({ orderItemId }) => orderItemId === itemId).map(toAnswer),
        quantity,
        unitPrice: money(item.unitPriceMinor),
        itemType: item.itemType,
        refundedQuantity:
          item.refundedQuantity +
          pendingItems
            .filter(({ orderItemId }) => orderItemId === itemId)
            .reduce((total, line) => total + line.quantity, 0),
      })),
      answers: order.answers.filter(({ orderItemId }) => orderItemId === null).map(toAnswer),
      tickets: order.tickets.map(({ id: ticketId, orderItemId, name, manualCode, ...ticket }) => ({
        id: ticketId,
        orderItemId,
        name,
        manualCode,
        status: ticket.status,
        isRefunding: refunding.has(ticketId),
        holderName: ticket.attendeeName || `${order.firstName} ${order.lastName}`,
        attendeeName: ticket.attendeeName,
        attendeeEmail: ticket.attendeeEmail,
        attendeeEmailedAt: ticket.attendeeEmailSentAt?.toISOString() ?? null,
        admittedAt: ticket.scans[0]?.scannedAt.toISOString() ?? null,
      })),
    };
  }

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
