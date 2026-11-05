import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { DomainEventRegistry } from '../../../core/outbox/domain-event-registry.js';
import { PAYMENT_SUCCEEDED_TOPIC } from '../../payments/index.js';

import { CheckoutCompletion } from './checkout-completion.service.js';

const payloadSchema = z.object({ accountId: z.string(), paymentIntentId: z.string() });

@Injectable()
export class PaymentSucceededHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly completion: CheckoutCompletion,
  ) {}

  onModuleInit(): void {
    this.registry.on(PAYMENT_SUCCEEDED_TOPIC, async (payload) => {
      const { accountId, paymentIntentId } = payloadSchema.parse(payload);

      await this.completion.fromPayment({ paymentIntentId, stripeAccountId: accountId });
    });
  }
}
