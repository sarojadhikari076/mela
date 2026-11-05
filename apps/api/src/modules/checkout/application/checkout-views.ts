import { Injectable } from '@nestjs/common';
import type { CheckoutView } from '@ticketpulse/contracts';

import { EnvService } from '#core/config/env.service.js';
import { Clock } from '#core/time/clock.js';

import { BasketService, type BasketGroup } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { OrdersRepository, signOrder } from '../../orders/index.js';
import { toCheckoutView } from '../domain/checkout-view.js';
import type { CheckoutRecord } from '../infrastructure/checkouts.repository.js';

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
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  /** The caller has already entered the checkout's organisation, so these reads are scoped. */
  async of(record: CheckoutRecord): Promise<CheckoutView> {
    const [event, order, questions] = await Promise.all([
      this.events.find(record.eventId),
      this.orders.findByCheckout(record.id),
      this.questionsFor(record),
    ]);

    return toCheckoutView({
      record,
      event,
      questions,
      now: this.clock.now(),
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
