import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { REFUND_CHANGED_TOPIC } from '../../payments/index.js';

import { RefundSettlement } from './refund-settlement.service.js';

const payloadSchema = z.object({ accountId: z.string(), stripeRefundId: z.string() });

@Injectable()
export class RefundChangedHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly settlement: RefundSettlement,
  ) {}

  onModuleInit(): void {
    this.registry.on(REFUND_CHANGED_TOPIC, (payload) => {
      // Stripe's own event, whose payload keeps its shape so one queued before a deploy parses.
      const { accountId, stripeRefundId } = payloadSchema.parse(payload);

      return this.settlement.fromProvider({
        provider: 'STRIPE',
        reference: stripeRefundId,
        accountId,
      });
    });
  }
}
