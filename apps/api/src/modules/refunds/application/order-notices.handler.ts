import { Injectable, type OnModuleInit } from '@nestjs/common';
import { SUPPORTED_CURRENCIES } from '@ticketpulse/contracts';
import { renderOrderNoticeEmail } from '@ticketpulse/emails';
import { formatMoney } from '@ticketpulse/i18n';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EnvService } from '../../../core/config/env.service.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { LivePublisher } from '../../../core/live/live.publisher.js';
import { EmailSender } from '../../../core/email/email-sender.js';
import { DomainEventRegistry } from '../../../core/outbox/domain-event-registry.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import { OrdersRepository, signOrder, type OrderRecord } from '../../orders/index.js';
import { RefundsRepository } from '../infrastructure/refunds.repository.js';
import { ORDER_REFUNDED_TOPIC } from './refund-settlement.service.js';
import { ORDER_CANCELLED_TOPIC } from './refunds.service.js';

const EVENT_CANCELLED = 'EVENT_CANCELLED';

const refundedSchema = z.object({ refundId: z.uuid() });
const cancelledSchema = z.object({ orderId: z.uuid() });

/** Tells the buyer. Each email is marked as sent, so a repeated event doesn't send it twice. */
@Injectable()
export class OrderNoticesHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly refunds: RefundsRepository,
    private readonly orders: OrdersRepository,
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
    notice: { subject: string; heading: string; paragraphs: string[]; hasTickets: boolean },
  ): Promise<void> {
    const { name: eventName } = await this.eventOf(order);
    const organiserName = await this.events.organiserName(order.eventId);
    const token = signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET'));

    await this.email.send({
      to: order.email,
      ...(await renderOrderNoticeEmail({
        ...notice,
        eventName,
        organiserName,
        orderCode: order.code,
        url: notice.hasTickets ? `${this.env.get('WEB_URL')}/orders/${order.code}#${token}` : null,
      })),
    });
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
      subject: `Your refund of ${amount}`,
      heading: `We’ve refunded ${amount}`,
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
      subject: `Your order ${order.code} was cancelled`,
      heading: 'Your order was cancelled',
      paragraphs: [
        ...(event.status === 'CANCELLED' ? ['This event has been cancelled.'] : []),
        'Your tickets for this order no longer work.',
      ],
      hasTickets: false,
    });
    await this.orders.markCancelEmailed(order, this.clock.now());
  }
}
