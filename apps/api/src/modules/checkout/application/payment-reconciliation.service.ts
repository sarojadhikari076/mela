import { Injectable, Logger } from '@nestjs/common';

import { reportProblem } from '#core/errors/report-problem.js';
import { Clock } from '#core/time/clock.js';

import { PaymentProviders, storedPayment, type PaymentRef } from '../../payments/index.js';
import { PromoRedemptionsRepository } from '../../promotions/index.js';
import { CheckoutsRepository, type OpenPayment } from '../infrastructure/checkouts.repository.js';

import { CheckoutCompletion } from './checkout-completion.service.js';

const MINUTE_MS = 60_000;
/** A webhook usually lands within seconds. This only picks up what it missed. */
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
  /** Payments the provider couldn't be asked about this run. They're asked again on the next. */
  failed: number;
};

/**
 * Doc 07: the provider is asked about every payment that started and has no order, so a webhook
 * that never arrived still ends in an order, or a refund if the tickets went. It goes through the
 * same `fromPayment` as the webhook, so the two can race and only one order is ever written. For a
 * provider with no webhook at all, this and the confirmation page are how a payment is heard of.
 */
@Injectable()
export class PaymentReconciliation {
  private readonly logger = new Logger(PaymentReconciliation.name);

  constructor(
    private readonly checkouts: CheckoutsRepository,
    private readonly completion: CheckoutCompletion,
    private readonly providers: PaymentProviders,
    private readonly redemptions: PromoRedemptionsRepository,
    private readonly clock: Clock,
  ) {}

  async run(): Promise<void> {
    const startedBefore = new Date(this.clock.now().getTime() - WEBHOOK_GRACE_MS);

    for (const organizationId of await this.checkouts.organizationsWithOpenPayments(
      startedBefore,
    )) {
      try {
        const result = await this.reconcile(organizationId);

        if (result.completed + result.refunded + result.closed + result.failed > 0) {
          this.logger.log(
            { organizationId, ...result },
            'Reconciled payments with their providers',
          );
        }
      } catch (error) {
        // One organisation's trouble, such as a provider refusing its account, mustn't stop the rest.
        reportProblem(this.logger, { organizationId, err: error }, 'Could not reconcile payments');
      }
    }
  }

  async reconcile(organizationId: string): Promise<ReconcileResult> {
    const result: ReconcileResult = { checked: 0, completed: 0, refunded: 0, closed: 0, failed: 0 };
    const now = this.clock.now();
    const payments = await this.checkouts.findOpenPayments(
      organizationId,
      new Date(now.getTime() - WEBHOOK_GRACE_MS),
      BATCH_SIZE,
    );

    for (const open of payments) {
      const payment = storedPayment(open);

      if (!payment) {
        continue;
      }

      result.checked += 1;

      try {
        await this.reconcileOne(organizationId, open, payment, now.getTime(), result);
      } catch (error) {
        // One payment a provider won't answer for mustn't stop the paid ones queued behind it.
        result.failed += 1;
        reportProblem(
          this.logger,
          { organizationId, checkoutId: open.id, ...payment, err: error },
          'Could not reconcile a payment',
        );
      }

      await this.checkouts.markPaymentChecked(organizationId, open.id, now);
    }

    if (payments.length === BATCH_SIZE) {
      this.logger.warn({ organizationId }, 'More open payments than one run checks');
    }

    return result;
  }

  private async reconcileOne(
    organizationId: string,
    open: OpenPayment,
    payment: PaymentRef,
    now: number,
    result: ReconcileResult,
  ): Promise<void> {
    const outcome = await this.completion.fromPayment(payment);

    if (outcome === 'completed' || outcome === 'refunded') {
      result[outcome] += 1;
      // Doc 10 alerts on this: it means a webhook went missing.
      reportProblem(
        this.logger,
        { organizationId, checkoutId: open.id, ...payment, outcome },
        'Reconciliation found a paid checkout the webhook missed',
      );
    }

    if (
      outcome === 'unpaid' &&
      isAbandoned(open, now) &&
      (await this.providers.get(payment.provider).cancelPayment(payment))
    ) {
      // The code's use was kept while this payment could still finish the order. It can't now, so
      // it goes back before the payment is forgotten: a crash between the two finds the payment
      // again next run, already cancelled, and giving back twice changes nothing.
      await this.redemptions.release(organizationId, open.id);
      await this.checkouts.clearPayment(organizationId, open.id);
      result.closed += 1;
    }
  }
}

/**
 * Stopping it means a buyer who left can't pay later for tickets they no longer hold. A provider
 * refuses once money is moving, so those stay and are asked about again.
 */
function isAbandoned({ status, paymentStartedAt }: OpenPayment, now: number): boolean {
  return (
    status !== 'OPEN' &&
    paymentStartedAt !== null &&
    paymentStartedAt.getTime() < now - ABANDONED_AFTER_MS
  );
}
