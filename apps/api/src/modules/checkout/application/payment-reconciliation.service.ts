import { Injectable, Logger } from '@nestjs/common';

import { Clock } from '../../../core/time/clock.js';
import { PaymentAccountsRepository, PaymentGateway } from '../../payments/index.js';
import { CheckoutsRepository, type OpenPayment } from '../infrastructure/checkouts.repository.js';

import { CheckoutCompletion } from './checkout-completion.service.js';

const MINUTE_MS = 60_000;
/** Stripe's webhook usually lands within seconds. This only picks up what it missed. */
const WEBHOOK_GRACE_MS = 5 * MINUTE_MS;
/** Long past the hold and its one extension, so no buyer is still on the payment step. */
const ABANDONED_AFTER_MS = 60 * MINUTE_MS;
/** Per organisation and run. Anything left waits for the next run. */
const BATCH_SIZE = 200;

export type ReconcileResult = {
  checked: number;
  completed: number;
  refunded: number;
  closed: number;
};

/**
 * Doc 07: Stripe is asked about every payment that started and has no order, so a webhook that
 * never arrived still ends in an order, or a refund if the tickets went. It goes through the same
 * `fromPayment` as the webhook, so the two can race and only one order is ever written.
 */
@Injectable()
export class PaymentReconciliation {
  private readonly logger = new Logger(PaymentReconciliation.name);

  constructor(
    private readonly checkouts: CheckoutsRepository,
    private readonly completion: CheckoutCompletion,
    private readonly accounts: PaymentAccountsRepository,
    private readonly gateway: PaymentGateway,
    private readonly clock: Clock,
  ) {}

  async run(): Promise<void> {
    const startedBefore = new Date(this.clock.now().getTime() - WEBHOOK_GRACE_MS);

    for (const organizationId of await this.checkouts.organizationsWithOpenPayments(
      startedBefore,
    )) {
      try {
        const result = await this.reconcile(organizationId);

        if (result.completed + result.refunded + result.closed > 0) {
          this.logger.log({ organizationId, ...result }, 'Reconciled payments with Stripe');
        }
      } catch (error) {
        // One organisation's trouble, such as Stripe refusing its account, mustn't stop the rest.
        this.logger.error({ organizationId, error }, 'Could not reconcile payments');
      }
    }
  }

  async reconcile(organizationId: string): Promise<ReconcileResult> {
    const result: ReconcileResult = { checked: 0, completed: 0, refunded: 0, closed: 0 };
    const now = this.clock.now().getTime();
    const account = await this.accounts.findByOrganization(organizationId);

    if (!account) {
      return result;
    }

    const payments = await this.checkouts.findOpenPayments(
      organizationId,
      new Date(now - WEBHOOK_GRACE_MS),
      BATCH_SIZE,
    );

    for (const payment of payments) {
      const { paymentIntentId } = payment;

      if (!paymentIntentId) {
        continue;
      }

      result.checked += 1;

      const outcome = await this.completion.fromPayment({
        paymentIntentId,
        stripeAccountId: account.stripeAccountId,
      });

      if (outcome === 'completed' || outcome === 'refunded') {
        result[outcome] += 1;
        // Doc 10 alerts on this: it means a webhook went missing.
        this.logger.error(
          { organizationId, checkoutId: payment.id, paymentIntentId, outcome },
          'Reconciliation found a paid checkout the webhook missed',
        );
      }

      if (
        outcome === 'unpaid' &&
        isAbandoned(payment, now) &&
        (await this.gateway.cancelPayment(account.stripeAccountId, paymentIntentId))
      ) {
        await this.checkouts.clearPayment(organizationId, payment.id);
        result.closed += 1;
      }
    }

    if (payments.length === BATCH_SIZE) {
      this.logger.warn({ organizationId }, 'More open payments than one run checks');
    }

    return result;
  }
}

/**
 * Stopping it means a buyer who left can't pay later for tickets they no longer hold. Stripe
 * refuses once money is moving, so those stay and are asked about again.
 */
function isAbandoned({ status, paymentStartedAt }: OpenPayment, now: number): boolean {
  return (
    status !== 'OPEN' &&
    paymentStartedAt !== null &&
    paymentStartedAt.getTime() < now - ABANDONED_AFTER_MS
  );
}
