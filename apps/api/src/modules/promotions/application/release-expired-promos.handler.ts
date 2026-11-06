import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { HOLD_EXPIRED_TOPIC } from '../../inventory/index.js';
import { PromoRedemptionsRepository } from '../infrastructure/promo-redemptions.repository.js';

const payloadSchema = z.object({ checkoutId: z.uuid() });

/** An abandoned checkout gives back its code's use, as it does its tickets. */
@Injectable()
export class ReleaseExpiredPromosHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly redemptions: PromoRedemptionsRepository,
  ) {}

  onModuleInit(): void {
    this.registry.on(HOLD_EXPIRED_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    await this.redemptions.releaseExpired(payloadSchema.parse(payload).checkoutId);
  }
}
