import { Injectable } from '@nestjs/common';

import { Clock } from '../../../core/time/clock.js';
import {
  PAYMENT_SUCCEEDED_TOPIC,
  REFUND_CHANGED_TOPIC,
  WebhookEventsRepository,
} from '../infrastructure/webhook-events.repository.js';

import { AccountReconciliation } from './account-reconciliation.service.js';

const PAYMENT_SUCCEEDED = 'payment_intent.succeeded';
const REFUND_EVENTS = new Set(['refund.created', 'refund.updated', 'refund.failed']);
const ACCOUNT_EVENTS = new Set([
  'v2.core.account[requirements].updated',
  'v2.core.account[configuration.merchant].updated',
  'v2.core.account[configuration.merchant].capability_status_updated',
]);
/** The organiser closed the account, or (v1, for accounts with a dashboard) removed TicketPulse. */
const DISCONNECT_EVENTS = new Set(['v2.core.account.closed', 'account.application.deauthorized']);

/**
 * Thin events say only that something changed. The account is always fetched, so an event arriving
 * late or out of order can't apply an old state. Doc 07 requires an unknown account to change nothing.
 */
@Injectable()
export class StripeWebhookProcessor {
  constructor(
    private readonly webhooks: WebhookEventsRepository,
    private readonly reconciliation: AccountReconciliation,
    private readonly clock: Clock,
  ) {}

  async process(providerEventId: string): Promise<void> {
    const event = await this.webhooks.find(providerEventId);

    if (!event || event.status !== 'RECEIVED') {
      return;
    }

    if (event.eventType === PAYMENT_SUCCEEDED && event.accountId && event.objectId) {
      await this.webhooks.finishWithEvent(
        providerEventId,
        PAYMENT_SUCCEEDED_TOPIC,
        { accountId: event.accountId, paymentIntentId: event.objectId },
        this.clock.now(),
      );
      return;
    }

    if (REFUND_EVENTS.has(event.eventType) && event.accountId && event.objectId) {
      await this.webhooks.finishWithEvent(
        providerEventId,
        REFUND_CHANGED_TOPIC,
        { accountId: event.accountId, stripeRefundId: event.objectId },
        this.clock.now(),
      );
      return;
    }

    const handled = event.accountId
      ? await this.onAccount(event.eventType, event.accountId)
      : false;

    await this.webhooks.finish(
      providerEventId,
      handled ? 'PROCESSED' : 'IGNORED',
      this.clock.now(),
    );
  }

  private onAccount(eventType: string, stripeAccountId: string): Promise<boolean> {
    if (DISCONNECT_EVENTS.has(eventType)) {
      return this.reconciliation.disconnect(stripeAccountId, this.clock.now());
    }

    return ACCOUNT_EVENTS.has(eventType)
      ? this.reconciliation.refresh(stripeAccountId)
      : Promise.resolve(false);
  }
}
