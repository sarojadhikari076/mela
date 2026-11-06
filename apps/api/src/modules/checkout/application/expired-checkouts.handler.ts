import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { HOLD_EXPIRED_TOPIC } from '../../inventory/index.js';
import { CheckoutsRepository } from '../infrastructure/checkouts.repository.js';

const payloadSchema = z.object({ checkoutId: z.uuid() });

@Injectable()
export class ExpiredCheckoutsHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly checkouts: CheckoutsRepository,
  ) {}

  onModuleInit(): void {
    this.registry.on(HOLD_EXPIRED_TOPIC, (payload) =>
      this.checkouts.markExpired(payloadSchema.parse(payload).checkoutId),
    );
  }
}
