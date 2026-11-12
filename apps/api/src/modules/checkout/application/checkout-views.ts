import { SUPPORTED_CURRENCIES, type CheckoutView, type EventView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { SmsSender } from '#core/sms/sms-sender.js';
import { Clock } from '#core/time/clock.js';

import { BasketService, type BasketGroup } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { OrdersRepository, signOrder } from '../../orders/index.js';
import { PaymentProviders } from '../../payments/index.js';
import { toCheckoutView } from '../domain/checkout-view.js';
import type { CheckoutRecord } from '../infrastructure/checkouts.repository.js';

/** Reads a view needs that its caller may have made already, on the same request. */
type KnownParts = { event?: EventView; questions?: BasketGroup[] };

/**
 * One checkout as its buyer's page reads it. The mapping itself is pure, in
 * `domain/checkout-view.ts`; this gathers what it needs and signs the order link, which is the one
 * part that needs a secret.
 */
@Injectable()
export class CheckoutViews {
  constructor(
    private readonly events: EventsService,
    private readonly baskets: BasketService,
    private readonly orders: OrdersRepository,
    private readonly providers: PaymentProviders,
    private readonly sms: SmsSender,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /**
   * The caller has already entered the checkout's organisation, so these reads are scoped. What it
   * already holds it passes in, and only a finished checkout can have an order to look for.
   */
  async of(record: CheckoutRecord, known: KnownParts = {}): Promise<CheckoutView> {
    const [event, order, questions] = await Promise.all([
      known.event ?? this.events.find(record.eventId),
      record.status === 'COMPLETED' ? this.orders.findByCheckout(record.id) : null,
      known.questions ?? this.questionsFor(record),
    ]);

    return toCheckoutView({
      record,
      event,
      questions,
      now: this.clock.now(),
      paymentProviders: this.providers
        .offered(z.enum(SUPPORTED_CURRENCIES).parse(record.currency))
        .map(({ id }) => id),
      smsCountries: this.sms.countries,
      order: order && {
        code: order.code,
        token: signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET')),
      },
    });
  }

  /** The whole-order questions a basket asks, which the details step also needs. */
  questionsFor({ eventId, items }: CheckoutRecord): Promise<BasketGroup[]> {
    return this.baskets.orderQuestions(
      eventId,
      items.map(({ ticketTypeId }) => ticketTypeId),
    );
  }
}
