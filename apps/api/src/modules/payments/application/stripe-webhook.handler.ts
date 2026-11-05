import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '../../../core/outbox/domain-event-registry.js';
import { STRIPE_WEBHOOK_TOPIC } from '../infrastructure/webhook-events.repository.js';

import { StripeWebhookProcessor } from './stripe-webhook.processor.js';

const payloadSchema = z.object({ providerEventId: z.string().min(1) });

@Injectable()
export class StripeWebhookHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly processor: StripeWebhookProcessor,
  ) {}

  onModuleInit(): void {
    this.registry.on(STRIPE_WEBHOOK_TOPIC, (payload) =>
      this.processor.process(payloadSchema.parse(payload).providerEventId),
    );
  }
}
