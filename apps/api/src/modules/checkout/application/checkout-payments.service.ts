import {
  languageOf,
  PAYMENT_PROVIDER_NAMES,
  storefrontPath,
  type CheckoutPayment,
  type CheckoutView,
  type CurrencyCode,
  type Language,
  type StartPayment,
} from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { Clock } from '#core/time/clock.js';

import { TicketsUnavailableError } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HoldsService, PAYMENT_EXTENSION_MS } from '../../inventory/index.js';
import { OrdersRepository } from '../../orders/index.js';
import {
  PaymentProviders,
  PaymentStillOpenError,
  storedPayment,
  type OpenPayment,
  type Payee,
  type PaymentProvider,
  type PaymentRef,
} from '../../payments/index.js';
import { hasContact } from '../domain/checkout-contact.js';
import {
  CheckoutChangedError,
  CheckoutNotFoundError,
  ContactRequiredError,
  DetailsMissingError,
  PaymentsUnavailableError,
} from '../domain/checkout-errors.js';
import { payableOf, priceOf } from '../domain/checkout-price.js';
import {
  CheckoutsRepository,
  type CheckoutRecord,
} from '../infrastructure/checkouts.repository.js';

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
    if (!(await this.providers.canCharge(organizationId, currency))) {
      throw new PaymentsUnavailableError();
    }
  }

  /**
   * The provider the buyer chose, or the first offered, and who it would pay, read once, so
   * starting a payment asks for the account once. A choice that isn't offered is refused.
   */
  private async chargingProvider(
    organizationId: string,
    currency: CurrencyCode,
    chosen: StartPayment['provider'],
  ): Promise<{ provider: PaymentProvider; payee: Payee }> {
    const provider = await this.providers.choose(organizationId, currency, chosen);
    const payee = provider && (await provider.payee(organizationId));

    if (!provider || !payee) {
      throw new PaymentsUnavailableError();
    }

    return { provider, payee };
  }

  async startPayment(
    id: string,
    token: string | undefined,
    { provider: chosen, language: asked }: StartPayment = {},
  ): Promise<CheckoutPayment> {
    return this.access.open(id, token, async (record) => {
      const { organizationId } = record;
      const now = this.clock.now();

      this.access.assertOpen(record);

      if (!record.firstName) {
        throw new DetailsMissingError();
      }

      // The order must reach its buyer: by email, or by a proved number it pays to text (453).
      if (!hasContact(record, { payableMinor: payableOf(priceOf(record)) })) {
        throw new ContactRequiredError();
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

      const { provider, payee } = await this.chargingProvider(
        organizationId,
        event.currency,
        chosen,
      );
      const expiresAt = new Date(record.expiresAt.getTime() + PAYMENT_EXTENSION_MS);

      if (await this.checkouts.startPayment(organizationId, id, now, expiresAt)) {
        await this.holds.extend(id, expiresAt);
      }

      const { open, attempt } = await this.openPaymentFor(record, provider);
      const language = await this.languageFor(record, asked);
      const { confirmation, url, ...started } = await provider
        .startPayment(
          {
            organizationId,
            checkoutId: id,
            amountMinor: price.totalMinor,
            platformFeeMinor: price.platformFeeMinor,
            currency: event.currency,
            description: event.name,
            attempt,
            returnUrl: `${this.env.get('WEB_URL')}${storefrontPath(language, `/e/${event.slug}/checkout/${id}`)}`,
          },
          payee,
          open,
        )
        .catch((error: unknown) => {
          if (error instanceof PaymentStillOpenError) {
            throw error;
          }

          reportProblem(
            this.logger,
            { err: error, checkoutId: id },
            'The provider refused a payment',
          );
          throw new PaymentsUnavailableError(NOT_CHARGED);
        });
      const payment: PaymentRef = { provider: provider.id, ...started };
      const saved = await this.checkouts.savePayment(organizationId, id, {
        payment,
        url,
        attempt,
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
   * The language the buyer is paying in (decision 440), saved when it isn't the checkout's yet: a
   * buyer can switch on the way, and a wallet returns them to, and emails them in, this one.
   */
  private async languageFor(record: CheckoutRecord, asked: Language | undefined) {
    const language = asked ?? languageOf(record.language);

    if (language !== record.language) {
      await this.checkouts.saveLanguage(record.organizationId, record.id, language);
    }

    return language;
  }

  /**
   * The payment the checkout already has through `provider`, for it to hand back or replace, and
   * the attempt a new one belongs to. One through another provider is a buyer changing wallet,
   * which is let go first and only if it can never be paid, so no one pays twice (decision 437).
   */
  private async openPaymentFor(
    record: CheckoutRecord,
    provider: PaymentProvider,
  ): Promise<{ open: OpenPayment | null; attempt: number }> {
    const stored = storedPayment(record);

    if (!stored || stored.provider === provider.id) {
      return {
        open: stored && { ...stored, url: record.paymentUrl },
        attempt: record.paymentAttempt,
      };
    }

    if (!(await this.providers.get(stored.provider).cancelPayment(stored))) {
      const name = PAYMENT_PROVIDER_NAMES[stored.provider];

      throw new PaymentStillOpenError(
        `You’ve started paying with ${name}. Finish there, or cancel on ${name}’s page, to pay another way.`,
      );
    }

    await this.checkouts.clearPayment(record.organizationId, record.id);

    // Clearing starts a new attempt, so nothing priced for the old one can be saved over this.
    return { open: null, attempt: record.paymentAttempt + 1 };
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
