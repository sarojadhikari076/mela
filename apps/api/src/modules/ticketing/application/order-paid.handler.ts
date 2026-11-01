import { Injectable, type OnModuleInit } from '@nestjs/common';
import { renderOrderEmail } from '@ticketpulse/emails';
import { formatDateTime, formatMoney } from '@ticketpulse/i18n';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EnvService } from '../../../core/config/env.service.js';
import { EmailSender } from '../../../core/email/email-sender.js';
import { DomainEventRegistry } from '../../../core/outbox/domain-event-registry.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { Clock } from '../../../core/time/clock.js';
import { EventsService } from '../../events/index.js';
import { ORDER_PAID_TOPIC, OrdersRepository, signOrder } from '../../orders/index.js';
import { TicketsRepository } from '../infrastructure/tickets.repository.js';

const payloadSchema = z.object({ orderId: z.uuid() });

/**
 * Tickets first, then the email, because the email leads to them. The link is rebuilt here, and
 * its fragment means a browser never sends the token to any server (doc 09).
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

    const { name, startsAt, timezone, venueName, city } = await this.cls.run(() => {
      this.tenant.enter(order.organizationId);

      return this.events.find(order.eventId);
    });
    const token = signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET'));
    const currency = order.currency;

    await this.email.send({
      to: order.email,
      ...(await renderOrderEmail({
        firstName: order.firstName,
        eventName: name,
        when: formatDateTime(startsAt, { timeZone: timezone }),
        where: [venueName, city].filter((part) => part !== '').join(', '),
        orderCode: order.code,
        lines: order.items.map(
          ({ nameSnapshot, quantity }) => `${String(quantity)} × ${nameSnapshot}`,
        ),
        total: formatMoney({ amountMinor: order.totalMinor, currency }),
        url: `${this.env.get('WEB_URL')}/orders/${order.code}#${token}`,
      })),
    });
    await this.orders.markEmailed(order.id, this.clock.now());
  }
}
