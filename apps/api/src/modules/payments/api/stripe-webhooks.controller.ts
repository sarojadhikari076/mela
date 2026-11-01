import { Controller, Headers, HttpCode, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';

import { Public } from '../../../core/authorization/policy.js';
import { WebhookSignatureInvalidError } from '../domain/payment-errors.js';
import { PaymentGateway } from '../infrastructure/payment-gateway.js';
import { WebhookEventsRepository } from '../infrastructure/webhook-events.repository.js';

/** Stores and acknowledges, and the worker does the rest, so Stripe never waits on our work. */
@ApiExcludeController()
@Controller('webhooks/stripe')
export class StripeWebhooksController {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly webhooks: WebhookEventsRepository,
  ) {}

  @Post()
  @Public()
  @HttpCode(204)
  async receive(
    @Req() { rawBody }: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<void> {
    if (!rawBody || !signature) {
      throw new WebhookSignatureInvalidError();
    }

    await this.webhooks.store(this.gateway.verifyWebhook(rawBody, signature));
  }
}
