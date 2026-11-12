import {
  languageOf,
  PAYMENT_PROVIDERS,
  storefrontPath,
  SUPPORTED_CURRENCIES,
  type BrandColorId,
  type Language,
} from '@mela/contracts';
import {
  renderOrderCancelledEmail,
  renderRefundNoticeEmail,
  renderTicketHolderRefundEmail,
  type OrderNoticeFacts,
  type RenderedEmail,
} from '@mela/emails';
import { formatMoney } from '@mela/i18n';
import { Injectable, type OnModuleInit } from '@nestjs/common';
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

type TellHoldersArgs = {
  language: Language;
  eventName: string;
  organiserName: string;
  brand: BrandColorId;
};

type SendArgs = {
  tag: string;
  hasTickets: boolean;
  /** Null for every ticket on the order. */
  voidedTicketIds: readonly string[] | null;
  /** The notice itself, worded by the email in the buyer's language (decision 440). */
  render: (facts: OrderNoticeFacts) => Promise<RenderedEmail>;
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
    { tag, hasTickets, voidedTicketIds, render }: SendArgs,
  ): Promise<void> {
    const { name: eventName } = await this.eventOf(order);
    const organiser = await this.events.organiser(order.eventId);
    const token = signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET'));
    const language = languageOf(order.language);
    const tickets = `${this.env.get('WEB_URL')}${storefrontPath(language, `/orders/${order.code}`)}`;

    await this.email.send({
      to: order.email,
      tag,
      ...(await render({
        site: this.email.site,
        language,
        eventName,
        organiserName: organiser.name,
        brand: organiser.brandColor,
        orderCode: order.code,
        url: hasTickets ? `${tickets}#${token}` : null,
      })),
    });
    await this.tellHolders(order, voidedTicketIds, {
      language,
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
    { language, eventName, organiserName, brand }: TellHoldersArgs,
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
          language,
          holderName: theirs[0]?.attendeeName.split(/\s+/)[0] || null,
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

    // A buyer who chose their phone over email has no address to tell. Doc 20 records the gap.
    if (!refund || !order || !order.email || refund.noticeSentAt || refund.status !== 'SUCCEEDED') {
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
      hasTickets: !isWhole,
      voidedTicketIds: refund.ticketIds,
      render: (facts) =>
        renderRefundNoticeEmail({
          ...facts,
          amount,
          isEventCancelled: refund.reason === EVENT_CANCELLED,
          // A wallet's refund goes back to the wallet, not to a card (decision 440).
          provider: z.enum(PAYMENT_PROVIDERS).nullable().parse(order.paymentProvider),
          voided,
          isWhole,
        }),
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

    if (!order || !order.email || order.cancelEmailSentAt) {
      return;
    }

    const event = await this.eventOf(order);

    await this.send(order, {
      tag: 'order-cancelled',
      hasTickets: false,
      voidedTicketIds: null,
      render: (facts) =>
        renderOrderCancelledEmail({ ...facts, isEventCancelled: event.status === 'CANCELLED' }),
    });
    await this.timeline.markCancelEmailed(order, this.clock.now());
  }
}
