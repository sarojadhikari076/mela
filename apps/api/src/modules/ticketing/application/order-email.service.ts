import {
  googleCalendarUrl,
  languageOf,
  storefrontPath,
  toIcs,
  type CalendarEvent,
  type Language,
} from '@mela/contracts';
import {
  attendeeCalendarNoteIn,
  calendarNoteIn,
  refundPolicyIn,
  renderAttendeeEmail,
  renderEventReminderEmail,
  renderOrderEmail,
} from '@mela/emails';
import { formatEventDay, formatEventStart } from '@mela/i18n';
import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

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

import {
  MAX_TICKETS_IN_EMAIL,
  orderEmailDetails,
  whereOf,
  type IssuedTicket,
} from './order-email-details.js';
import { TicketIssuer } from './ticket-issuer.service.js';
import { TicketPdfService } from './ticket-pdf.service.js';

const CALENDAR_FILE = 'event.ics';

/**
 * Tickets first, then the email, because the email leads to them. The link is rebuilt here, and
 * its fragment means a browser never sends the token to any server (doc 09). QR codes travel as
 * inline attachments, not hosted images, because a credential must never sit in a URL.
 * The PDF goes with it, so a group past the email's limit still has every ticket.
 */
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

  /** A storefront page in the buyer's language (decision 440). */
  private webUrl(language: Language, path: `/${string}`): string {
    return `${this.env.get('WEB_URL')}${storefrontPath(language, path)}`;
  }

  /** The order's tickets page. The token is in the fragment, which a browser never sends. */
  private orderUrl(order: OrderRecord): string {
    const token = signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET'));

    return `${this.webUrl(languageOf(order.language), `/orders/${order.code}`)}#${token}`;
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
    // The buyer's, which they chose for the people they bought for too.
    const language = languageOf(order.language);
    const { timezone: timeZone } = event;
    const { place } = whereOf(event);
    const calendar: CalendarEvent = {
      id: order.code,
      title: event.name,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      location: place,
      description: attendeeCalendarNoteIn(language, event.name),
      url: this.webUrl(language, '/'),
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
          language,
          buyerName: `${order.firstName} ${order.lastName}`,
          eventName: event.name,
          organiserName: organiser.name,
          brand: organiser.brandColor,
          imageUrl: event.coverImageUrl,
          when: formatEventStart(event.startsAt, { timeZone, language }),
          ...whereOf(event).venue,
          calendarUrl: googleCalendarUrl(calendar),
          tickets: shown.map(({ id, name, manualCode, attendeeName }) => ({
            name,
            code: manualCode,
            imageId: id,
            holderName: attendeeName || null,
          })),
          ticketsLeftOut: theirs.length - shown.length,
          refundPolicy: refundPolicyIn(language, event),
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
    const language = languageOf(order.language);
    const { timezone: timeZone } = event;
    const { place } = whereOf(event);
    const now = this.clock.now();

    await this.email.send({
      to: order.email,
      tag: 'event-reminder',
      ...(await renderEventReminderEmail({
        site: this.email.site,
        language,
        firstName: order.firstName,
        eventName: event.name,
        organiserName: organiser.name,
        brand: organiser.brandColor,
        imageUrl: event.coverImageUrl,
        when: formatEventStart(event.startsAt, { timeZone, language }),
        ...whereOf(event).venue,
        calendarUrl: googleCalendarUrl({
          id: order.code,
          title: event.name,
          startsAt: event.startsAt,
          endsAt: event.endsAt,
          location: place,
          description: calendarNoteIn(language, order.code),
          url: this.webUrl(language, '/find-tickets'),
        }),
        orderCode: order.code,
        startsIn: startsIn(new Date(event.startsAt), now, timeZone, (value) =>
          formatEventDay(value, { timeZone, language }),
        ),
        ticketCount: tickets.length,
        url: this.orderUrl(order),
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
    const language = languageOf(order.language);
    const url = this.orderUrl(order);
    const calendar: CalendarEvent = {
      id: order.code,
      title: event.name,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      location: whereOf(event).place,
      description: calendarNoteIn(language, order.code),
      url: this.webUrl(language, '/find-tickets'),
    };
    const pdf = await this.pdf.forOrder(order);

    await this.email.send({
      to: order.email,
      tag: order.kind === 'GUEST' ? 'guest-list' : 'order-confirmation',
      ...(await renderOrderEmail(
        orderEmailDetails({
          site: this.email.site,
          order,
          event,
          organiser,
          tickets,
          url,
          calendar,
        }),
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
