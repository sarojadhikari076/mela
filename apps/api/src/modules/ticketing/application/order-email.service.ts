import {
  describeRefundPolicy,
  googleCalendarUrl,
  SUPPORTED_CURRENCIES,
  toIcs,
  type BrandColorId,
  type CalendarEvent,
  type EventView,
} from '@mela/contracts';
import {
  renderAttendeeEmail,
  renderEventReminderEmail,
  renderOrderEmail,
  type OrderEmailProps,
} from '@mela/emails';
import { formatDate, formatLongDate, formatMoney, formatTime } from '@mela/i18n';
import { inCurrency } from '@mela/pricing';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender, type EmailAttachment } from '#core/email/email-sender.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { OrderTimeline, signOrder, type OrderRecord } from '../../orders/index.js';
import { startsIn } from '../domain/starts-in.js';
import { signTicket } from '../domain/ticket-credential.js';
import { renderTicketQr } from '../infrastructure/ticket-qr.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

import { TicketIssuer } from './ticket-issuer.service.js';
import { TicketPdfService } from './ticket-pdf.service.js';

/** Enough to get a group in. Beyond this, a mail client would clip the message. */
/** Who sells the event an email is about, and the colour it is accented with. */
type Organiser = { name: string; brandColor: BrandColorId };

const MAX_TICKETS_IN_EMAIL = 20;

const CALENDAR_FILE = 'event.ics';

type IssuedTicket = Awaited<ReturnType<TicketsRepository['listForOrder']>>[number];

/**
 * Tickets first, then the email, because the email leads to them. The link is rebuilt here, and
 * its fragment means a browser never sends the token to any server (doc 09). QR codes travel as
 * inline attachments, not hosted images, because a credential must never sit in a URL.
 * The PDF goes with it, so a group past the email's limit still has every ticket.
 */
/** Everything one confirmation email is rendered from. */
type OrderEmailArgs = {
  order: OrderRecord;
  event: EventView;
  organiser: Organiser;
  tickets: readonly IssuedTicket[];
  url: string;
  calendar: CalendarEvent;
};

/**
 * What a calendar entry says about the tickets. Never the order's own link: its fragment is the
 * credential, and a calendar entry is sent to Google in a query string, synced and shared.
 */
const calendarNote = (orderCode: string) =>
  `Your tickets are order ${orderCode}. Open them from your confirmation email.`;

@Injectable()
export class OrderEmailService {
  constructor(
    private readonly timeline: OrderTimeline,
    private readonly tickets: TicketsRepository,
    private readonly issuer: TicketIssuer,
    private readonly events: EventsService,
    private readonly email: EmailSender,
    private readonly pdf: TicketPdfService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /** Where a buyer proves their email and gets their tickets again, with no token in it. */
  private get findTicketsUrl(): string {
    return `${this.env.get('WEB_URL')}/find-tickets`;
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

  private details({
    order,
    event,
    organiser,
    tickets,
    url,
    calendar,
  }: OrderEmailArgs): OrderEmailProps {
    const site = this.email.site;
    const { timezone: timeZone, venueName, venueAddress, city } = event;
    const currency = z.enum(SUPPORTED_CURRENCIES).parse(order.currency);
    const money = inCurrency(currency);
    const shown = tickets.slice(0, MAX_TICKETS_IN_EMAIL);
    const place = [venueName, venueAddress, city].filter((part) => part !== '').join(', ');

    return {
      site,
      firstName: order.firstName,
      eventName: event.name,
      organiserName: organiser.name,
      brand: organiser.brandColor,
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
      tickets: shown.map(({ id, name, manualCode, attendeeName }) => ({
        name,
        code: manualCode,
        imageId: id,
        holderName: attendeeName || null,
      })),
      ticketsLeftOut: tickets.length - shown.length,
      url,
      refundPolicy: describeRefundPolicy(event),
      minimumAge: event.minimumAge,
      isGuest: order.kind === 'GUEST',
    };
  }

  private eventOf({ organizationId, eventId }: OrderRecord) {
    return this.cls.run(() => {
      this.tenant.enter(organizationId);

      return this.events.find(eventId);
    });
  }

  /**
   * One email for each address, however many tickets it holds. It carries only those tickets and
   * no order link, because that link opens all of them.
   */
  async sendToAttendees(order: OrderRecord): Promise<void> {
    const tickets = await this.tickets.listForAttendeeEmail(order.id);

    if (tickets.length === 0) {
      return;
    }

    const event = await this.eventOf(order);
    const organiser = await this.events.organiser(order.eventId);
    const { timezone: timeZone, venueName, venueAddress, city } = event;
    const place = [venueName, venueAddress, city].filter((part) => part !== '').join(', ');
    const calendar: CalendarEvent = {
      id: order.code,
      title: event.name,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      location: place,
      description: `Your ticket for ${event.name}.`,
      url: this.env.get('WEB_URL'),
    };

    for (const [to, theirs] of Map.groupBy(tickets, ({ attendeeEmail }) => attendeeEmail)) {
      const shown = theirs.slice(0, MAX_TICKETS_IN_EMAIL);
      const ids = theirs.map(({ id }) => id);
      const pdf = await this.pdf.forOrder(order, ids);

      await this.email.send({
        to,
        tag: 'attendee-tickets',
        ...(await renderAttendeeEmail({
          site: this.email.site,
          buyerName: `${order.firstName} ${order.lastName}`,
          eventName: event.name,
          organiserName: organiser.name,
          brand: organiser.brandColor,
          imageUrl: event.coverImageUrl,
          when: `${formatLongDate(event.startsAt, { timeZone })}, ${formatTime(event.startsAt, { timeZone })}`,
          venueName,
          venueAddress: [venueAddress, city].filter((part) => part !== '').join(', '),
          directionsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`,
          calendarUrl: googleCalendarUrl(calendar),
          tickets: shown.map(({ id, name, manualCode, attendeeName }) => ({
            name,
            code: manualCode,
            imageId: id,
            holderName: attendeeName || null,
          })),
          ticketsLeftOut: theirs.length - shown.length,
          refundPolicy: describeRefundPolicy(event),
          minimumAge: event.minimumAge,
        })),
        attachments: [
          ...(await this.ticketImages(shown)),
          {
            filename: CALENDAR_FILE,
            content: Buffer.from(toIcs(calendar)).toString('base64'),
            contentType: 'text/calendar',
          },
          ...(pdf
            ? [
                {
                  filename: 'tickets.pdf',
                  content: pdf.toString('base64'),
                  contentType: 'application/pdf',
                },
              ]
            : []),
        ],
      });
      await this.issuer.markAttendeeEmailed(order, ids, to, this.clock.now());
    }
  }

  /**
   * The day before. It leads to the tickets page rather than carrying QR codes, so the newest
   * state of each ticket is what the buyer shows, and a forwarded reminder lets nobody in.
   */
  async sendReminder(order: OrderRecord): Promise<void> {
    const event = await this.eventOf(order);
    const tickets = (await this.tickets.listForOrder(order.id)).filter(
      ({ status }) => status === 'VALID',
    );

    // Every ticket was refunded since the order was listed.
    if (tickets.length === 0) {
      return;
    }

    const organiser = await this.events.organiser(order.eventId);
    const token = signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET'));
    const url = `${this.env.get('WEB_URL')}/orders/${order.code}#${token}`;
    const { timezone: timeZone, venueName, venueAddress, city } = event;
    const place = [venueName, venueAddress, city].filter((part) => part !== '').join(', ');
    const now = this.clock.now();

    await this.email.send({
      to: order.email,
      tag: 'event-reminder',
      ...(await renderEventReminderEmail({
        site: this.email.site,
        firstName: order.firstName,
        eventName: event.name,
        organiserName: organiser.name,
        brand: organiser.brandColor,
        imageUrl: event.coverImageUrl,
        when: `${formatLongDate(event.startsAt, { timeZone })}, ${formatTime(event.startsAt, { timeZone })}`,
        venueName,
        venueAddress: [venueAddress, city].filter((part) => part !== '').join(', '),
        directionsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`,
        calendarUrl: googleCalendarUrl({
          id: order.code,
          title: event.name,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          location: place,
          description: calendarNote(order.code),
          url: this.findTicketsUrl,
        }),
        orderCode: order.code,
        startsIn: startsIn(new Date(event.startsAt), now, timeZone, (value) =>
          formatLongDate(value, { timeZone }),
        ),
        ticketCount: tickets.length,
        url,
        minimumAge: event.minimumAge,
      })),
    });
    await this.timeline.markReminded(order, now);
  }

  /** Only tickets that still work, so a resend after a partial refund is the right one. */
  async send(order: OrderRecord): Promise<void> {
    const event = await this.eventOf(order);
    const organiser = await this.events.organiser(order.eventId);
    const tickets = (await this.tickets.listForOrder(order.id)).filter(
      ({ status }) => status === 'VALID',
    );
    const token = signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET'));
    const url = `${this.env.get('WEB_URL')}/orders/${order.code}#${token}`;
    const calendar: CalendarEvent = {
      id: order.code,
      title: event.name,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      location: [event.venueName, event.venueAddress, event.city].join(', '),
      description: calendarNote(order.code),
      url: this.findTicketsUrl,
    };
    const pdf = await this.pdf.forOrder(order);

    await this.email.send({
      to: order.email,
      tag: order.kind === 'GUEST' ? 'guest-list' : 'order-confirmation',
      ...(await renderOrderEmail(
        this.details({ order, event, organiser, tickets, url, calendar }),
      )),
      attachments: [
        ...(await this.ticketImages(tickets.slice(0, MAX_TICKETS_IN_EMAIL))),
        {
          filename: CALENDAR_FILE,
          content: Buffer.from(toIcs(calendar)).toString('base64'),
          contentType: 'text/calendar',
        },
        ...(pdf
          ? [
              {
                filename: `tickets-${order.code}.pdf`,
                content: pdf.toString('base64'),
                contentType: 'application/pdf',
              },
            ]
          : []),
      ],
    });
    await this.timeline.markEmailed(order, this.clock.now());
  }
}
