import {
  languageOf,
  PAYMENT_PROVIDER_NAMES,
  PAYMENT_PROVIDERS,
  storefrontPath,
  SUPPORTED_CURRENCIES,
} from '@mela/contracts';
import { renderLatePaymentRefundEmail, renderRefundByHandEmail } from '@mela/emails';
import { formatMoney } from '@mela/i18n';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { EventsService } from '../../events/index.js';
import { priceOf } from '../domain/checkout-price.js';
import { LATE_PAYMENT_REFUNDED_TOPIC, LATE_REFUND_REASONS } from '../domain/checkout-topics.js';
import {
  CheckoutsRepository,
  type CheckoutRecord,
} from '../infrastructure/checkouts.repository.js';

/**
 * Notices written before decision 419 carry the checkout alone, and were all for sold-out tickets.
 * Those before 437 were all refunded through the provider.
 */
const payloadSchema = z.object({
  checkoutId: z.uuid(),
  amountMinor: z.int().nonnegative().optional(),
  reason: z.enum(LATE_REFUND_REASONS).default('SOLD_OUT'),
  byHand: z.boolean().default(false),
});

type Owed = { reason: (typeof LATE_REFUND_REASONS)[number]; amount: string };

/**
 * Doc 07's rare case: money arrived for a checkout that could not become an order, most often
 * because the hold ended and the last places went to someone else. Without this, the buyer would
 * see a charge and a refund on their card and nothing from us.
 *
 * Money owed back by hand (decision 437) also goes to `SUPPORT_EMAIL`, first, so a failure retries
 * the request to send it before the promise to the buyer, and once, by its idempotency key. That
 * includes a buyer who gave only a number, who has no address to tell. Without `SUPPORT_EMAIL` it is
 * reported as a problem, which is all there is to find it by.
 */
@Injectable()
export class LatePaymentEmailHandler implements OnModuleInit {
  private readonly logger = new Logger(LatePaymentEmailHandler.name);

  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly checkouts: CheckoutsRepository,
    private readonly events: EventsService,
    private readonly email: EmailSender,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
  ) {}

  onModuleInit(): void {
    this.registry.on(LATE_PAYMENT_REFUNDED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { checkoutId, amountMinor, reason, byHand } = payloadSchema.parse(payload);
    const checkout = await this.checkouts.find(checkoutId);

    // Data retention may have removed the checkout since. A buyer who gave only a number still
    // has money owed, so support hears of it below whether or not there is an address to tell.
    if (!checkout) {
      return;
    }

    const event = await this.cls.run(() => {
      this.tenant.enter(checkout.organizationId);

      return this.events.find(checkout.eventId);
    });
    const site = this.email.site;
    // The checkout's, which is the language the buyer paid in (decision 440).
    const language = languageOf(checkout.language);
    const organiserName = (await this.events.organiser(checkout.eventId)).name;
    // What was paid, which for a payment that didn't match its basket is not the basket's price.
    const amount = formatMoney({
      amountMinor: amountMinor ?? priceOf(checkout).totalMinor,
      currency: z.enum(SUPPORTED_CURRENCIES).parse(checkout.currency),
    });
    const provider = z.enum(PAYMENT_PROVIDERS).nullable().parse(checkout.paymentProvider);
    const byHandThrough = byHand && provider ? PAYMENT_PROVIDER_NAMES[provider] : undefined;

    if (byHandThrough !== undefined) {
      await this.askSupport(checkout, { reason, amount }, byHandThrough, event.name, organiserName);
    }

    // A buyer who gave only a number has no address to tell; support still hears of it above.
    if (!checkout.email) {
      return;
    }

    await this.email.send({
      to: checkout.email,
      tag: 'late-payment-refund',
      idempotencyKey: `late-payment-refund/${checkout.id}`,
      ...(await renderLatePaymentRefundEmail({
        site,
        language,
        firstName: checkout.firstName || null,
        eventName: event.name,
        organiserName,
        amount,
        eventUrl: `${site.webUrl}${storefrontPath(language, `/e/${event.slug}`)}`,
        reason,
        ...(byHandThrough !== undefined && { byHandThrough }),
      })),
    });
  }

  private async askSupport(
    checkout: CheckoutRecord,
    { reason, amount }: Owed,
    providerName: string,
    eventName: string,
    organiserName: string,
  ): Promise<void> {
    const supportEmail = this.env.get('SUPPORT_EMAIL');
    const transactionId = checkout.paymentReference ?? '';

    if (!supportEmail) {
      reportProblem(
        this.logger,
        { checkoutId: checkout.id, transactionId, amount },
        `No SUPPORT_EMAIL, so nobody is asked to send this back through ${providerName}`,
      );

      return;
    }

    // Keyed, so the buyer's email failing and the job running again doesn't ask staff twice to
    // send the same money back.
    await this.email.send({
      to: supportEmail,
      tag: 'refund-by-hand',
      idempotencyKey: `refund-by-hand/${checkout.id}`,
      ...(await renderRefundByHandEmail({
        site: this.email.site,
        providerName,
        amount,
        transactionId,
        eventName,
        organiserName,
        checkoutId: checkout.id,
        reason,
      })),
    });
  }
}
