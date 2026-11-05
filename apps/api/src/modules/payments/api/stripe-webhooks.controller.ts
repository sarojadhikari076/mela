import { Controller, Headers, HttpCode, Post, Req, type RawBodyRequest } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Request } from 'express';

import { Public } from '../../../core/authorization/policy.js';
import { WebhookSignatureInvalidError } from '../domain/payment-errors.js';
import { PaymentGateway, type VerifiedWebhook } from '../infrastructure/payment-gateway.js';
import { WebhookEventsRepository } from '../infrastructure/webhook-events.repository.js';

function verified(
  gateway: PaymentGateway,
  rawBody: Buffer | undefined,
  signature: string | undefined,
): VerifiedWebhook {
  if (!rawBody || !signature) {
    throw new WebhookSignatureInvalidError();
  }

  return gateway.verifyWebhook(rawBody, signature);
}

/** Stores and acknowledges, and the worker does the rest, so Stripe never waits on our work. */
@ApiExcludeController()
/** Stripe sends bursts from a few addresses, and a signature already proves who it is. */
@SkipThrottle()
@Controller('webhooks/stripe')
export class StripeWebhooksController {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly webhooks: WebhookEventsRepository,
  ) {}

  /** Stripe refuses to send snapshot and thin events to one address, so each has a route. */
  @Post()
  @Public()
  @HttpCode(204)
  async receive(
    @Req() { rawBody }: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<void> {
    await this.webhooks.store(verified(this.gateway, rawBody, signature));
  }

  @Post('accounts')
  @Public()
  @HttpCode(204)
  async receiveAccounts(
    @Req() { rawBody }: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ): Promise<void> {
    await this.webhooks.store(verified(this.gateway, rawBody, signature));
  }
}
