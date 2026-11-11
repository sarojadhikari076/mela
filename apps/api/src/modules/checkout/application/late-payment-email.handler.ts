import { SUPPORTED_CURRENCIES } from '@mela/contracts';
import { renderLatePaymentRefundEmail } from '@mela/emails';
import { formatMoney } from '@mela/i18n';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { EventsService } from '../../events/index.js';
import { priceOf } from '../domain/checkout-price.js';
import { LATE_PAYMENT_REFUNDED_TOPIC, LATE_REFUND_REASONS } from '../domain/checkout-topics.js';
import { CheckoutsRepository } from '../infrastructure/checkouts.repository.js';

/** Notices written before decision 419 carry the checkout alone, and were all for sold-out tickets. */
const payloadSchema = z.object({
  checkoutId: z.uuid(),
  amountMinor: z.int().nonnegative().optional(),
  reason: z.enum(LATE_REFUND_REASONS).default('SOLD_OUT'),
});

/**
 * Doc 07's rare case: money arrived for a checkout that could not become an order, most often
 * because the hold ended and the last places went to someone else. Without this, the buyer would
 * see a charge and a refund on their card and nothing from us.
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
    const { checkoutId, amountMinor, reason } = payloadSchema.parse(payload);
    const checkout = await this.checkouts.find(checkoutId);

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
        // What was paid, which for a payment that didn't match its basket is not the basket's price.
        amount: formatMoney({
          amountMinor: amountMinor ?? priceOf(checkout).totalMinor,
          currency: z.enum(SUPPORTED_CURRENCIES).parse(checkout.currency),
        }),
        eventUrl: `${site.webUrl}/e/${event.slug}`,
        reason,
      })),
    });
  }
}
