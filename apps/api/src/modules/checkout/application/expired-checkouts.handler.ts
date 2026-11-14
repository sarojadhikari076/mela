import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { HOLD_EXPIRED_TOPIC } from '../../inventory/index.js';
import { PromoRedemptionsRepository } from '../../promotions/index.js';
import { CheckoutsRepository } from '../infrastructure/checkouts.repository.js';

const payloadSchema = z.object({ checkoutId: z.uuid() });

/**
 * A lapsed checkout closes, and gives back its code's use as it did its tickets — unless a payment
 * is still open on it. That payment can still finish the order (doc 07), and a use given back while
 * it could would let a single-use code be applied, and paid for, again and again. Reconciliation
 * gives the use back when it closes the abandoned payment, and a late payment that can't become an
 * order gives it back when it is refunded.
 */
@Injectable()
export class ExpiredCheckoutsHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly checkouts: CheckoutsRepository,
    private readonly redemptions: PromoRedemptionsRepository,
  ) {}

  onModuleInit(): void {
    this.registry.on(HOLD_EXPIRED_TOPIC, (payload) => this.handle(payload));
  }

  /** Safe to repeat: a closed checkout stays closed, and only a held use can be given back. */
  async handle(payload: unknown): Promise<void> {
    const { checkoutId } = payloadSchema.parse(payload);

    await this.checkouts.markExpired(checkoutId);

    if (!(await this.checkouts.hasPayment(checkoutId))) {
      await this.redemptions.releaseExpired(checkoutId);
    }
  }
}
