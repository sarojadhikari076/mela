import { Injectable, type OnModuleInit } from '@nestjs/common';
import { SUPPORTED_CURRENCIES, type BrandColorId } from '@ticketpulse/contracts';
import { renderOrderNoticeEmail, renderTicketHolderRefundEmail } from '@ticketpulse/emails';
import { formatMoney } from '@ticketpulse/i18n';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import {
  OrdersRepository,
  OrderTimeline,
  signOrder,
  type OrderRecord,
} from '../../orders/index.js';
import { TicketsRepository } from '../../ticketing/index.js';
import { RefundsRepository } from '../infrastructure/refunds.repository.js';

import { ORDER_REFUNDED_TOPIC } from './refund-settlement.service.js';
import { ORDER_CANCELLED_TOPIC } from './refunds.service.js';

const EVENT_CANCELLED = 'EVENT_CANCELLED';

const refundedSchema = z.object({ refundId: z.uuid() });
const cancelledSchema = z.object({ orderId: z.uuid() });

type TellHoldersArgs = { eventName: string; organiserName: string; brand: BrandColorId };

type SendArgs = {
  tag: string;
  subject: string;
  eyebrow: string;
  heading: string;
  paragraphs: string[];
  highlight?: { label: string; value: string };
  hasTickets: boolean;
  /** Null for every ticket on the order. */
  voidedTicketIds: readonly string[] | null;
};

/** Tells the buyer. Each email is marked as sent, so a repeated event doesn't send it twice. */
@Injectable()
export class OrderNoticesHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly refunds: RefundsRepository,
    private readonly orders: OrdersRepository,
    private readonly timeline: OrderTimeline,
    private readonly tickets: TicketsRepository,
    private readonly events: EventsService,
    private readonly email: EmailSender,
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
  ) {}

  onModuleInit(): void {
    this.registry.on(ORDER_REFUNDED_TOPIC, (payload) => this.refunded(payload));
    this.registry.on(ORDER_CANCELLED_TOPIC, (payload) => this.cancelled(payload));
  }

  private eventOf({ organizationId, eventId }: OrderRecord) {
    return this.cls.run(() => {
      this.tenant.enter(organizationId);

      return this.events.find(eventId);
    });
  }

  private async send(
    order: OrderRecord,
    { tag, hasTickets, voidedTicketIds, ...notice }: SendArgs,
  ): Promise<void> {
    const { name: eventName } = await this.eventOf(order);
    const organiser = await this.events.organiser(order.eventId);
    const token = signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET'));

    await this.email.send({
      to: order.email,
      tag,
      ...(await renderOrderNoticeEmail({
        ...notice,
        site: this.email.site,
        eventName,
        organiserName: organiser.name,
        brand: organiser.brandColor,
        orderCode: order.code,
        url: hasTickets ? `${this.env.get('WEB_URL')}/orders/${order.code}#${token}` : null,
      })),
    });
    await this.tellHolders(order, voidedTicketIds, {
      eventName,
      organiserName: organiser.name,
      brand: organiser.brandColor,
    });
  }

  /**
   * Someone the buyer sent a ticket to would otherwise find out at the door. They hear only that
   * their ticket stopped working, with no amount, because the money was the buyer's.
   */
  private async tellHolders(
    order: OrderRecord,
    voidedTicketIds: readonly string[] | null,
    { eventName, organiserName, brand }: TellHoldersArgs,
  ): Promise<void> {
    const voided = (await this.tickets.listForOrder(order.id)).filter(
      ({ id, attendeeEmail, attendeeEmailSentAt }) =>
        (voidedTicketIds === null || voidedTicketIds.includes(id)) &&
        attendeeEmailSentAt !== null &&
        attendeeEmail.toLowerCase() !== order.email.toLowerCase(),
    );

    for (const [to, theirs] of Map.groupBy(voided, ({ attendeeEmail }) => attendeeEmail)) {
      await this.email.send({
        to,
        tag: 'ticket-holder-refund',
        ...(await renderTicketHolderRefundEmail({
          site: this.email.site,
          holderName: theirs[0]?.attendeeName.split(/\s+/)[0] || 'there',
          buyerName: `${order.firstName} ${order.lastName}`,
          eventName,
          organiserName,
          brand,
          ticketCount: theirs.length,
        })),
      });
    }
  }

  async refunded(payload: unknown): Promise<void> {
    const refund = await this.refunds.find(refundedSchema.parse(payload).refundId);
    const order = refund && (await this.orders.find(refund.orderId));

    if (!refund || !order || refund.noticeSentAt || refund.status !== 'SUCCEEDED') {
      return;
    }

    const amount = formatMoney({
      amountMinor: refund.amountMinor,
      currency: z.enum(SUPPORTED_CURRENCIES).parse(refund.currency),
    });
    const voided = refund.ticketIds.length;
    const isWhole = order.status === 'REFUNDED';

    await this.send(order, {
      tag: 'refund',
      subject: `Your refund of ${amount}`,
      eyebrow: refund.reason === EVENT_CANCELLED ? 'Event cancelled' : 'Refund',
      heading: `We’ve refunded ${amount}`,
      highlight: { label: 'Refunded', value: amount },
      paragraphs: [
        ...(refund.reason === EVENT_CANCELLED ? ['This event has been cancelled.'] : []),
        'It goes back to the card you paid with, and usually arrives within 5 to 10 working days.',
        ...(voided > 0
          ? [
              isWhole
                ? 'Your tickets for this order no longer work.'
                : `${String(voided)} of your tickets no longer work. Any others are still valid.`,
            ]
          : []),
      ],
      hasTickets: !isWhole,
      voidedTicketIds: refund.ticketIds,
    });
    await this.prisma.$transaction(async (transaction) => {
      await this.refunds.markNoticed(transaction, refund.id, this.clock.now());
      await this.orders.recordEvent(transaction, {
        order,
        type: 'REFUND_EMAILED',
        data: { to: order.email, amountMinor: String(refund.amountMinor) },
      });
    });

    this.live.publish(order.organizationId, { topic: 'orders', eventId: order.eventId });
  }

  async cancelled(payload: unknown): Promise<void> {
    const order = await this.orders.find(cancelledSchema.parse(payload).orderId);

    if (!order || order.cancelEmailSentAt) {
      return;
    }

    const event = await this.eventOf(order);

    await this.send(order, {
      tag: 'order-cancelled',
      subject: `Your order ${order.code} was cancelled`,
      eyebrow: event.status === 'CANCELLED' ? 'Event cancelled' : 'Order cancelled',
      heading: 'Your order was cancelled',
      paragraphs: [
        ...(event.status === 'CANCELLED' ? ['This event has been cancelled.'] : []),
        'Your tickets for this order no longer work.',
      ],
      hasTickets: false,
      voidedTicketIds: null,
    });
    await this.timeline.markCancelEmailed(order, this.clock.now());
  }
}
