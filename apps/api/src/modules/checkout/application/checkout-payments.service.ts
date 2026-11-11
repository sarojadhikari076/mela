import type { CheckoutPayment, CheckoutView, CurrencyCode } from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { TicketsUnavailableError } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HoldsService, PAYMENT_EXTENSION_MS } from '../../inventory/index.js';
import { OrdersRepository } from '../../orders/index.js';
import {
  PaymentProviders,
  storedPayment,
  type Payee,
  type PaymentProvider,
  type PaymentRef,
} from '../../payments/index.js';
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

/** Said whenever a payment never reached the provider, so a buyer is never left wondering. */
const NOT_CHARGED = "You haven't been charged. Try again shortly.";

/**
 * The payment step: asking the provider the checkout's currency names for a payment, and asking it
 * afterwards what happened (decision 434). Both the amount and the fee come from `priceOf`, never
 * from the browser, and the free-order path finishes the checkout here with no provider at all.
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
    private readonly providers: PaymentProviders,
    private readonly completion: CheckoutCompletion,
    private readonly holds: HoldsService,
    private readonly orders: OrdersRepository,
    private readonly events: EventsService,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /**
   * Refuses a basket with a price on it when nobody can take the money: no provider sells in its
   * currency, or the organiser can't be paid through the one that does. Called before any hold as
   * well as here, so a buyer never fills in details for a sale that cannot finish.
   */
  async assertChargeable(organizationId: string, currency: CurrencyCode): Promise<void> {
    await this.chargingProvider(organizationId, currency);
  }

  /** The provider and who it would pay, read once, so starting a payment asks for the account once. */
  private async chargingProvider(
    organizationId: string,
    currency: CurrencyCode,
  ): Promise<{ provider: PaymentProvider; payee: Payee }> {
    const provider = this.providers.forCurrency(currency);
    const payee = provider && (await provider.payee(organizationId));

    if (!provider || !payee) {
      throw new PaymentsUnavailableError();
    }

    return { provider, payee };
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
          confirmation: null,
        };
      }

      const { provider, payee } = await this.chargingProvider(organizationId, event.currency);
      const expiresAt = new Date(record.expiresAt.getTime() + PAYMENT_EXTENSION_MS);

      if (await this.checkouts.startPayment(organizationId, id, now, expiresAt)) {
        await this.holds.extend(id, expiresAt);
      }

      const stored = storedPayment(record);
      const open = stored && { ...stored, url: record.paymentUrl };
      const { confirmation, url, ...started } = await provider
        .startPayment(
          {
            organizationId,
            checkoutId: id,
            amountMinor: price.totalMinor,
            platformFeeMinor: price.platformFeeMinor,
            currency: event.currency,
            description: event.name,
            attempt: record.paymentAttempt,
            returnUrl: `${this.env.get('WEB_URL')}/e/${event.slug}/checkout/${id}`,
          },
          payee,
          open,
        )
        .catch((error: unknown) => {
          this.logger.error({ err: error, checkoutId: id }, 'The provider refused a payment');
          throw new PaymentsUnavailableError(NOT_CHARGED);
        });
      const payment: PaymentRef = { provider: provider.id, ...started };
      const saved = await this.checkouts.savePayment(organizationId, id, {
        payment,
        url,
        attempt: record.paymentAttempt,
        replacing: open,
      });

      // A code went on or came off in another tab while the provider was asked. This payment is
      // for the old price and how to confirm it never left the server, so cancelling it can't
      // catch a buyer out.
      if (!saved) {
        await provider.cancelPayment(payment);
        throw new CheckoutChangedError();
      }

      return { orderCode: null, confirmation };
    });
  }

  /**
   * For the confirmation page, which can arrive before the webhook. Asks the provider, so a browser
   * still decides nothing, and a missed webhook can't leave a paid buyer with no tickets.
   */
  confirmPayment(id: string, token: string | undefined): Promise<CheckoutView> {
    return this.access.open(id, token, async (record) => {
      const payment = storedPayment(record);

      if (payment) {
        await this.completion.fromPayment(payment);
      }

      const latest = await this.checkouts.find(id);

      if (!latest) {
        throw new CheckoutNotFoundError();
      }

      return this.views.of(latest);
    });
  }
}
