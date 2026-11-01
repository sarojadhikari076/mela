import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { AuditLog, SYSTEM_ACTOR } from '../../../core/audit/audit-log.js';
import { Clock } from '../../../core/time/clock.js';
import { PaymentAccountsRepository } from '../infrastructure/payment-accounts.repository.js';
import { PaymentGateway } from '../infrastructure/payment-gateway.js';
import { WebhookEventsRepository } from '../infrastructure/webhook-events.repository.js';

const PAYMENT_SUCCEEDED = 'payment_intent.succeeded';
const ACCOUNT_EVENTS = new Set([
  'v2.core.account[requirements].updated',
  'v2.core.account[configuration.merchant].updated',
  'v2.core.account[configuration.merchant].capability_status_updated',
]);

/**
 * Thin events say only that something changed. The account is always fetched, so an event arriving
 * late or out of order can't apply an old state. Doc 07 requires an unknown account to change nothing.
 */
@Injectable()
export class StripeWebhookProcessor {
  constructor(
    private readonly cls: ClsService,
    private readonly audit: AuditLog,
    private readonly webhooks: WebhookEventsRepository,
    private readonly accounts: PaymentAccountsRepository,
    private readonly gateway: PaymentGateway,
    private readonly clock: Clock,
  ) {}

  async process(providerEventId: string): Promise<void> {
    const event = await this.webhooks.find(providerEventId);

    if (!event || event.status !== 'RECEIVED') {
      return;
    }

    if (event.eventType === PAYMENT_SUCCEEDED && event.accountId && event.objectId) {
      await this.webhooks.finishWithPayment(
        providerEventId,
        { accountId: event.accountId, paymentIntentId: event.objectId },
        this.clock.now(),
      );
      return;
    }

    const account =
      event.accountId && ACCOUNT_EVENTS.has(event.eventType)
        ? await this.accounts.findByStripeAccount(event.accountId)
        : null;

    if (account) {
      const state = await this.gateway.retrieveAccount(account.stripeAccountId);
      const name = await this.accounts.organizationName(account.organizationId);

      await this.cls.run(async () => {
        this.audit.enter(SYSTEM_ACTOR);
        await this.accounts.applyState(account.stripeAccountId, name, state);
      });
    }

    await this.webhooks.finish(
      providerEventId,
      account ? 'PROCESSED' : 'IGNORED',
      this.clock.now(),
    );
  }
}
