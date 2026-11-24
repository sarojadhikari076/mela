import {
  DOOR_PAYMENTS,
  DEFAULT_TIMEZONE,
  isUuid,
  minorToDecimal,
  toCurrencyCode,
  toPhoneChannel,
} from '@mela/contracts';
import type {
  AttendeeList,
  ExportOrdersQuery,
  ListAttendeesQuery,
  ListOrdersQuery,
  ListOrganizationOrdersQuery,
  OrderDetail,
  OrderList,
  OrderSummary,
  SensitiveAnswers,
} from '@mela/contracts';
import { inCurrency } from '@mela/pricing';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toCsv } from '#core/http/csv.js';
import { toPage } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { EventsService } from '../../events/index.js';
import { paymentSummaryOf, refundsThrough } from '../../payments/index.js';
import { OrderNotFoundError } from '../domain/order-errors.js';
import { toOrderEvent } from '../domain/order-event-view.js';
import { toRefundView } from '../domain/refund-view.js';
import { OrdersReaderRepository } from '../infrastructure/orders-reader.repository.js';

type SummaryRow = {
  id: string;
  code: string;
  status: OrderSummary['status'];
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  totalMinor: number;
  currency: string;
  paidAt: Date;
  eventId: string;
  event: { name: string };
  items: { quantity: number }[];
  doorPayment: string | null;
};

const addOnRefundsSchema = z.array(z.object({ orderItemId: z.uuid(), quantity: z.number().int() }));

function toSummary(row: SummaryRow): OrderSummary {
  const { id, code, status, firstName, lastName, email, phone, totalMinor, paidAt, items } = row;

  return {
    id,
    code,
    status,
    buyerName: `${firstName} ${lastName}`,
    email,
    phone,
    itemCount: items.reduce((total, { quantity }) => total + quantity, 0),
    total: { amountMinor: totalMinor, currency: toCurrencyCode(row.currency) },
    paidAt: paidAt.toISOString(),
    eventId: row.eventId,
    eventName: row.event.name,
    doorPayment: row.doorPayment === null ? null : z.enum(DOOR_PAYMENTS).parse(row.doorPayment),
  };
}

type ToAnswerArgs = { question: string; answer: string };

const toAnswer = ({ question, answer }: ToAnswerArgs) => ({
  question,
  answer,
});

@Injectable()
export class OrdersService {
  constructor(
    private readonly orders: OrdersReaderRepository,
    private readonly events: EventsService,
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

  /**
   * A day in `from` or `to` means the event's own calendar day, because that is the clock these
   * rows are shown on. Across an organisation it is the UK's, for the same reason: the list
   * formats every `paidAt` in `Europe/London` whatever event it came from.
   */
  async list(eventId: string, query: ListOrdersQuery): Promise<OrderList> {
    const { timezone } = await this.events.find(eventId);

    return this.listAcrossEvents({ ...query, eventId }, timezone);
  }

  async listAcrossEvents(
    query: ListOrganizationOrdersQuery,
    timeZone: string = DEFAULT_TIMEZONE,
  ): Promise<OrderList> {
    const { rows, total, counts, ...more } = await this.orders.list(query, timeZone);

    return { ...toPage(rows.map(toSummary), total, query, more), counts };
  }

  /** Health-related answers are never in a download. See doc 09. */
  async exportCsv(query: ExportOrdersQuery): Promise<string> {
    const scope = await this.exportScope(query.eventId);
    // A download is the list it was started from, so the day range has to read the same clock.
    const timeZone = query.eventId
      ? (await this.events.find(query.eventId)).timezone
      : DEFAULT_TIMEZONE;
    const rows = await this.orders.listForExport(query, timeZone);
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
          minorToDecimal(totalMinor),
          minorToDecimal(row.refundedMinor),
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

    const { rows, total, ...more } = await this.orders.attendees(eventId, query);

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
      more,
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
    const money = inCurrency(toCurrencyCode(order.currency));
    const pending = refunds.filter(({ status }) => status === 'PENDING');
    const refunding = new Set(pending.flatMap(({ ticketIds }) => ticketIds));
    const pendingItems = pending.flatMap(({ items }) => addOnRefundsSchema.parse(items));
    const pendingMinor = pending.reduce((total, { amountMinor }) => total + amountMinor, 0);

    return {
      ...toSummary(order),
      kind: order.kind,
      soldByName: order.soldBy?.name ?? null,
      version: order.version,
      timezone: order.event.timezone,
      subtotal: money(order.subtotalMinor),
      discount: money(order.discountMinor),
      promoCode: order.promoCode,
      bookingFee: money(order.buyerFeeMinor),
      messageFee: money(order.messageFeeMinor),
      platformFee: money(order.platformFeeMinor - platformFeeRefundedMinor),
      vat: money(order.vatMinor),
      organiserReceives: money(
        order.totalMinor - refundedMinor - order.platformFeeMinor + platformFeeRefundedMinor,
      ),
      refunded: money(refundedMinor),
      refundable: money(
        ['PAID', 'PARTIALLY_REFUNDED'].includes(order.status) &&
          refundsThrough(order.paymentProvider)
          ? order.totalMinor - refundedMinor - pendingMinor
          : 0,
      ),
      refunds: refunds.map(toRefundView),
      invoice: order.invoice && {
        ...order.invoice,
        issuedAt: order.invoice.issuedAt.toISOString(),
      },
      timeline: order.timeline.map(toOrderEvent),
      feeMode: order.feeMode,
      nameFields: { firstName: order.firstName, lastName: order.lastName },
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
      phoneChannel: toPhoneChannel(order.phoneChannel),
      isPhoneVerified: order.phoneVerifiedAt !== null,
      payment: paymentSummaryOf(order),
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
}
