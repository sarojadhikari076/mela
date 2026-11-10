import type { CheckoutPayment, CheckoutView } from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';

import { Clock } from '#core/time/clock.js';

import { TicketsUnavailableError } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HoldsService, PAYMENT_EXTENSION_MS } from '../../inventory/index.js';
import { OrdersRepository } from '../../orders/index.js';
import { PaymentAccountsRepository, PaymentGateway, payoutStatus } from '../../payments/index.js';
import {
  CheckoutChangedError,
  CheckoutNotFoundError,
  DetailsMissingError,
  PaymentsUnavailableError,
} from '../domain/checkout-errors.js';
import { priceOf } from '../domain/checkout-price.js';
import { CheckoutsRepository } from '../infrastructure/checkouts.repository.js';

import { CheckoutAccess } from './checkout-access.js';
import { CheckoutCompletion } from './checkout-completion.service.js';
import { CheckoutViews } from './checkout-views.js';

/** Said whenever a payment never reached Stripe, so a buyer is never left wondering. */
const NOT_CHARGED = "You haven't been charged. Try again shortly.";

/**
 * The payment step: asking Stripe for a payment on the organiser's own account, and asking it
 * afterwards what happened. Both the amount and the fee come from `priceOf`, never from the
 * browser, and the free-order path finishes the checkout here without Stripe at all.
 *
 * Separate from `CheckoutsService`, which owns the basket and the buyer's details. They share
 * `CheckoutAccess`, so both answer a buyer's token the same way.
 */
@Injectable()
export class CheckoutPayments {
  private readonly logger = new Logger(CheckoutPayments.name);

  constructor(
    private readonly access: CheckoutAccess,
    private readonly checkouts: CheckoutsRepository,
    private readonly views: CheckoutViews,
    private readonly accounts: PaymentAccountsRepository,
    private readonly gateway: PaymentGateway,
    private readonly completion: CheckoutCompletion,
    private readonly holds: HoldsService,
    private readonly orders: OrdersRepository,
    private readonly events: EventsService,
    private readonly clock: Clock,
  ) {}

  /**
   * Refuses a basket with a price on it when the organiser can't be paid. Called before any hold
   * as well as here, so a buyer never fills in details for a sale that cannot finish.
   */
  async assertChargeable(organizationId: string): Promise<void> {
    await this.chargeableAccount(organizationId);
  }

  private async chargeableAccount(organizationId: string) {
    const account = await this.accounts.findByOrganization(organizationId);

    if (!account || payoutStatus(account) !== 'ACTIVE') {
      throw new PaymentsUnavailableError();
    }

    return account;
  }

  private publishableKey(): string {
    try {
      return this.gateway.publishableKey;
    } catch {
      throw new PaymentsUnavailableError(NOT_CHARGED);
    }
  }

  async startPayment(id: string, token: string | undefined): Promise<CheckoutPayment> {
    return this.access.open(id, token, async (record) => {
      const { organizationId } = record;
      const now = this.clock.now();

      this.access.assertOpen(record);

      if (!record.email) {
        throw new DetailsMissingError();
      }

      // Asked again here, because a checkout lives for up to 25 minutes and the event can be
      // cancelled inside them. Charging then would only be a refund the organiser has to send.
      const event = await this.events.find(record.eventId);

      if (event.status !== 'PUBLISHED') {
        throw new TicketsUnavailableError();
      }

      const price = priceOf(record);

      if (price.totalMinor === 0) {
        await this.completion.complete(record, null);

        return {
          orderCode: (await this.orders.findByCheckout(id))?.code ?? null,
          publishableKey: null,
          stripeAccountId: null,
          clientSecret: null,
        };
      }

      const account = await this.chargeableAccount(organizationId);

      // Asked first, so a server with no key refuses before anything changes.
      const publishableKey = this.publishableKey();
      const expiresAt = new Date(record.expiresAt.getTime() + PAYMENT_EXTENSION_MS);

      if (await this.checkouts.startPayment(organizationId, id, now, expiresAt)) {
        await this.holds.extend(id, expiresAt);
      }

      const { id: paymentIntentId, clientSecret } = await this.gateway
        .createPayment({
          checkoutId: id,
          accountId: account.stripeAccountId,
          amountMinor: price.totalMinor,
          platformFeeMinor: price.platformFeeMinor,
          currency: record.currency,
          description: event.name,
          attempt: record.paymentAttempt,
        })
        .catch((error: unknown) => {
          this.logger.error({ err: error, checkoutId: id }, 'Stripe refused a payment');
          throw new PaymentsUnavailableError(NOT_CHARGED);
        });

      const saved = await this.checkouts.savePaymentIntent(organizationId, id, {
        paymentIntentId,
        attempt: record.paymentAttempt,
      });

      // A code went on or came off in another tab while Stripe was asked. This payment is for the
      // old price and its secret never left the server, so cancelling it can't catch a buyer out.
      if (!saved) {
        await this.gateway.cancelPayment(account.stripeAccountId, paymentIntentId);
        throw new CheckoutChangedError();
      }

      return {
        orderCode: null,
        publishableKey,
        stripeAccountId: account.stripeAccountId,
        clientSecret,
      };
    });
  }

  /**
   * For the confirmation page, which can arrive before the webhook. Asks Stripe, so a browser
   * still decides nothing, and a missed webhook can't leave a paid buyer with no tickets.
   */
  confirmPayment(id: string, token: string | undefined): Promise<CheckoutView> {
    return this.access.open(id, token, async ({ paymentIntentId, organizationId }) => {
      const account = await this.accounts.findByOrganization(organizationId);

      if (paymentIntentId && account) {
        await this.completion.fromPayment({
          paymentIntentId,
          stripeAccountId: account.stripeAccountId,
        });
      }

      const record = await this.checkouts.find(id);

      if (!record) {
        throw new CheckoutNotFoundError();
      }

      return this.views.of(record);
    });
  }
}
