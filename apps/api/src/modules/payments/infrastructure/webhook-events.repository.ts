import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../core/database/prisma.service.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';

import type { VerifiedWebhook } from './payment-gateway.js';

export const STRIPE_WEBHOOK_TOPIC = 'stripe.webhook_received';
export const PAYMENT_SUCCEEDED_TOPIC = 'payment.succeeded';

export const REFUND_CHANGED_TOPIC = 'refund.changed';

const PROVIDER = 'stripe';

export type WebhookEventStatus = 'RECEIVED' | 'PROCESSED' | 'IGNORED';

@Injectable()
export class WebhookEventsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** In one transaction, so a stored event always gets worked on. A replay adds nothing. */
  async store({
    id: providerEventId,
    type: eventType,
    accountId,
    objectId,
  }: VerifiedWebhook): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.webhookEvent.createMany({
        data: { provider: PROVIDER, providerEventId, eventType, accountId, objectId },
        skipDuplicates: true,
      });

      if (count > 0) {
        await writeOutboxEvent(transaction, STRIPE_WEBHOOK_TOPIC, { providerEventId });
      }
    });
  }

  find(providerEventId: string) {
    return this.prisma.webhookEvent.findUnique({
      where: { provider_providerEventId: { provider: PROVIDER, providerEventId } },
    });
  }

  async finish(providerEventId: string, status: WebhookEventStatus, now: Date): Promise<void> {
    await this.prisma.webhookEvent.update({
      where: { provider_providerEventId: { provider: PROVIDER, providerEventId } },
      data: { status, processedAt: now },
    });
  }

  /** `checkout` owns what a payment means, and `refunds` a refund. This says only what happened. */
  async finishWithEvent(
    providerEventId: string,
    topic: string,
    payload: Record<string, string>,
    now: Date,
  ): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      await transaction.webhookEvent.update({
        where: { provider_providerEventId: { provider: PROVIDER, providerEventId } },
        data: { status: 'PROCESSED', processedAt: now },
      });
      await writeOutboxEvent(transaction, topic, payload);
    });
  }
}
