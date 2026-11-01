import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  describeRefundPolicy,
  googleCalendarUrl,
  SUPPORTED_CURRENCIES,
  toIcs,
  type CalendarEvent,
  type EventView,
} from '@ticketpulse/contracts';
import { renderOrderEmail, type OrderEmailProps } from '@ticketpulse/emails';
import { formatDate, formatLongDate, formatMoney, formatTime } from '@ticketpulse/i18n';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EnvService } from '../../../core/config/env.service.js';
import { EmailSender, type EmailAttachment } from '../../../core/email/email-sender.js';
import { DomainEventRegistry } from '../../../core/outbox/domain-event-registry.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import {
  ORDER_PAID_TOPIC,
  OrdersRepository,
  signOrder,
  type OrderRecord,
} from '../../orders/index.js';
import { signTicket } from '../domain/ticket-credential.js';
import { renderTicketQr } from '../infrastructure/ticket-qr.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

const payloadSchema = z.object({ orderId: z.uuid() });

/** Enough to get a group in. Beyond this, a mail client would clip the message. */
const MAX_TICKETS_IN_EMAIL = 20;

const CALENDAR_FILE = 'event.ics';

type IssuedTicket = Awaited<ReturnType<TicketsRepository['listForOrder']>>[number];

/**
 * Tickets first, then the email, because the email leads to them. The link is rebuilt here, and
 * its fragment means a browser never sends the token to any server (doc 09). QR codes travel as
 * inline attachments, not hosted images, because a credential must never sit in a URL.
 */
@Injectable()
export class OrderPaidHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly orders: OrdersRepository,
    private readonly tickets: TicketsRepository,
    private readonly events: EventsService,
    private readonly email: EmailSender,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.registry.on(ORDER_PAID_TOPIC, (payload) => this.handle(payload));
  }

  private async ticketImages(tickets: readonly IssuedTicket[]): Promise<EmailAttachment[]> {
    const secret = this.env.get('TICKET_SIGNING_SECRET');

    return Promise.all(
      tickets.map(async ({ id, eventId, keyId, manualCode }) => {
        const credential = signTicket(secret, { eventId, ticketId: id, keyId });

        return {
          filename: `ticket-${manualCode}.png`,
          content: (await renderTicketQr(credential)).toString('base64'),
          contentType: 'image/png',
          contentId: id,
        };
      }),
    );
  }

  private details(
    order: OrderRecord,
    event: EventView,
    organiserName: string,
    tickets: readonly IssuedTicket[],
    url: string,
    calendar: CalendarEvent,
  ): OrderEmailProps {
    const { timezone: timeZone, venueName, venueAddress, city } = event;
    const currency = z.enum(SUPPORTED_CURRENCIES).parse(order.currency);
    const money = (amountMinor: number) => ({ amountMinor, currency });
    const shown = tickets.slice(0, MAX_TICKETS_IN_EMAIL);
    const place = [venueName, venueAddress, city].filter((part) => part !== '').join(', ');

    return {
      firstName: order.firstName,
      eventName: event.name,
      organiserName,
      imageUrl: event.coverImageUrl,
      when: `${formatLongDate(event.startsAt, { timeZone })}, ${formatTime(event.startsAt, { timeZone })}`,
      venueName,
      venueAddress: [venueAddress, city].filter((part) => part !== '').join(', '),
      directionsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`,
      calendarUrl: googleCalendarUrl(calendar),
      orderCode: order.code,
      paidOn: formatDate(order.paidAt),
      lines: order.items.map(({ nameSnapshot, quantity, choiceNames, ...item }) => ({
        name: nameSnapshot,
        quantity,
        choices: choiceNames,
        total: formatMoney(money(item.unitPriceMinor * quantity - item.discountMinor)),
      })),
      bookingFee: order.buyerFeeMinor > 0 ? formatMoney(money(order.buyerFeeMinor)) : null,
      vat: order.vatMinor > 0 ? formatMoney(money(order.vatMinor)) : null,
      total: formatMoney(money(order.totalMinor)),
      tickets: shown.map(({ id, name, manualCode }) => ({ name, code: manualCode, imageId: id })),
      ticketsLeftOut: tickets.length - shown.length,
      url,
      refundPolicy: describeRefundPolicy(event),
      minimumAge: event.minimumAge,
    };
  }

  async handle(payload: unknown): Promise<void> {
    const { orderId } = payloadSchema.parse(payload);
    const order = await this.orders.find(orderId);

    if (!order) {
      return;
    }

    await this.tickets.issue(order);

    if (order.emailSentAt) {
      return;
    }

    const event = await this.cls.run(() => {
      this.tenant.enter(order.organizationId);

      return this.events.find(order.eventId);
    });
    const organiserName = await this.events.organiserName(order.eventId);
    const tickets = await this.tickets.listForOrder(order.id);
    const token = signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET'));
    const url = `${this.env.get('WEB_URL')}/orders/${order.code}#${token}`;
    const calendar: CalendarEvent = {
      id: order.code,
      title: event.name,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      location: [event.venueName, event.venueAddress, event.city].join(', '),
      description: `Your tickets, order ${order.code}: ${url}`,
      url,
    };

    await this.email.send({
      to: order.email,
      ...(await renderOrderEmail(
        this.details(order, event, organiserName, tickets, url, calendar),
      )),
      attachments: [
        ...(await this.ticketImages(tickets.slice(0, MAX_TICKETS_IN_EMAIL))),
        {
          filename: CALENDAR_FILE,
          content: Buffer.from(toIcs(calendar)).toString('base64'),
          contentType: 'text/calendar',
        },
      ],
    });
    await this.orders.markEmailed(order.id, this.clock.now());
  }
}
