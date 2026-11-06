import { Injectable, type OnModuleInit } from '@nestjs/common';
import { SUPPORTED_CURRENCIES } from '@ticketpulse/contracts';
import { renderLatePaymentRefundEmail } from '@ticketpulse/emails';
import { formatMoney } from '@ticketpulse/i18n';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { EventsService } from '../../events/index.js';
import { priceOf } from '../domain/checkout-price.js';
import { LATE_PAYMENT_REFUNDED_TOPIC } from '../domain/checkout-topics.js';
import { CheckoutsRepository } from '../infrastructure/checkouts.repository.js';

const payloadSchema = z.object({ checkoutId: z.uuid() });

/**
 * Doc 07's rare case: the money arrived after the hold ended and the last places went to someone
 * else. Without this, the buyer saw a charge and a refund on their card and nothing from us.
 */
@Injectable()
export class LatePaymentEmailHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly checkouts: CheckoutsRepository,
    private readonly events: EventsService,
    private readonly email: EmailSender,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
  ) {}

  onModuleInit(): void {
    this.registry.on(LATE_PAYMENT_REFUNDED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const checkout = await this.checkouts.find(payloadSchema.parse(payload).checkoutId);

    // Details are saved before payment starts, so an address is always there. Data retention may
    // have removed the checkout since.
    if (!checkout?.email) {
      return;
    }

    const event = await this.cls.run(() => {
      this.tenant.enter(checkout.organizationId);

      return this.events.find(checkout.eventId);
    });
    const site = this.email.site;

    await this.email.send({
      to: checkout.email,
      tag: 'late-payment-refund',
      ...(await renderLatePaymentRefundEmail({
        site,
        firstName: checkout.firstName || 'there',
        eventName: event.name,
        organiserName: (await this.events.organiser(checkout.eventId)).name,
        amount: formatMoney({
          amountMinor: priceOf(checkout).totalMinor,
          currency: z.enum(SUPPORTED_CURRENCIES).parse(checkout.currency),
        }),
        eventUrl: `${site.webUrl}/e/${event.slug}`,
      })),
    });
  }
}
