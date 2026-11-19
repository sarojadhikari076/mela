import { randomUUID } from 'node:crypto';

import { languageOf, storefrontPath, toPhoneChannel } from '@mela/contracts';
import { ticketsSms } from '@mela/emails';
import { formatEventStart } from '@mela/i18n';
import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { EnvService } from '#core/config/env.service.js';
import { sendScopeName } from '#core/email/send-scope.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { EventsService } from '../../events/index.js';
import { MessagesRepository, PaidMessages } from '../../messaging/index.js';
import { OrderTimeline, signOrderLink, type OrderRecord } from '../../orders/index.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

/** Phones linkify a bare domain, and the scheme would take eight of an SMS's 160 places. */
const SECURE_SCHEME = 'https://';

/** Resends Mela pays for on one order, after the buyer's own fee covered the first text. */
const MAX_RESENDS = 3;

/**
 * An order's tickets by SMS, to the number its buyer proved at checkout (decision 448). The text
 * carries a link to the tickets page rather than the tickets: the newest state of each is what
 * shows at the door, and the short token in its fragment never reaches a server's logs.
 *
 * The buyer paid for the text with the order (decision 453), so `PaidMessages` sends an order's
 * first one at most once, and a resend only when someone asks for it, at most `MAX_RESENDS` times:
 * each is Mela's own cost.
 */
/** The resend's own name: the job sending it, or a fresh one outside a job, which never retries. */
function resendKey(): string {
  return `resend:${sendScopeName() ?? randomUUID()}`;
}

@Injectable()
export class OrderTexts {
  private readonly logger = new Logger(OrderTexts.name);

  constructor(
    private readonly messages: PaidMessages,
    private readonly sent: MessagesRepository,
    private readonly timeline: OrderTimeline,
    private readonly tickets: TicketsRepository,
    private readonly events: EventsService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
  ) {}

  async send(order: OrderRecord, purpose: 'TICKETS' | 'RESEND'): Promise<void> {
    const channel = toPhoneChannel(order.phoneChannel);

    // A box office buyer's number was typed by the seller with the buyer there, and paid for at
    // the counter, so it is texted unproved; it opens no orders by phone (decision 458).
    if (!channel || (!order.phoneVerifiedAt && order.kind !== 'BOX_OFFICE')) {
      return;
    }

    const valid = (await this.tickets.listForOrder(order.id)).filter(
      ({ status }) => status === 'VALID',
    );

    // Every ticket was refunded since, so there is nothing left to show at the door.
    if (valid.length === 0) {
      return;
    }

    if (purpose === 'RESEND' && (await this.sent.countResends(order.id, channel)) >= MAX_RESENDS) {
      this.logger.warn(`Order ${order.code} has been texted again ${String(MAX_RESENDS)} times`);

      return;
    }

    const event = await this.eventOf(order);
    const language = languageOf(order.language);
    const outcome = await this.messages.send({
      organizationId: order.organizationId,
      eventId: order.eventId,
      channel,
      purpose,
      orderId: order.id,
      to: order.phone,
      text: ticketsSms({
        language,
        eventName: event.name,
        ticketCount: valid.length,
        when: formatEventStart(event.startsAt, { timeZone: event.timezone, language }),
        url: this.linkFor(order),
      }),
      tag: purpose === 'TICKETS' ? 'tickets' : 'tickets-resent',
      // A resend is asked for each time, so it is named by the job sending it: a retry of that job
      // finds its row and texts nothing, and keeps the three resends for the organiser's clicks.
      ...(purpose === 'RESEND' && { sendKey: resendKey() }),
    });

    if (outcome !== 'ALREADY_SENT') {
      await this.timeline.markTexted(order, outcome === 'SENT');
    }
  }

  /** The tickets page in the buyer's language, with the SMS's own short token. */
  private linkFor(order: OrderRecord): string {
    const path = storefrontPath(languageOf(order.language), `/orders/${order.code}`);
    const token = signOrderLink(order.id, this.env.get('TICKET_SIGNING_SECRET'));
    const url = `${this.env.get('WEB_URL')}${path}#${token}`;

    return url.startsWith(SECURE_SCHEME) ? url.slice(SECURE_SCHEME.length) : url;
  }

  private eventOf({ organizationId, eventId }: OrderRecord) {
    return this.cls.run(() => {
      this.tenant.enter(organizationId);

      return this.events.find(eventId);
    });
  }
}
