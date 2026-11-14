import type { Prisma, Refund } from '@mela/db';
import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import { z } from 'zod';

import { AuditLog, SYSTEM_ACTOR } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { Clock } from '#core/time/clock.js';

import { HoldsService } from '../../inventory/index.js';
import { OrdersRepository, refundedStatus, reversedStatus } from '../../orders/index.js';
import {
  PaymentProviders,
  placeOf,
  RefundRefusedError,
  storedPayment,
  type PaymentRef,
} from '../../payments/index.js';
import { feeGivenBack, isCollectedByMela, LedgerService } from '../../payouts/index.js';
import { PromoRedemptionsRepository } from '../../promotions/index.js';
import { TicketsRepository } from '../../ticketing/index.js';
import { RefundsRepository } from '../infrastructure/refunds.repository.js';

export const ORDER_REFUNDED_TOPIC = 'order.refunded';

/** Long enough for the request that made a refund to have finished with it. */
const STALE_AFTER_MS = 60_000;
/**
 * How long a refund the provider has never acknowledged is sent again. Stripe remembers an
 * idempotency key for 24 hours, and after that the same request would be a second refund, so the
 * sweeper stops well inside it and the organiser is told to try again.
 */
const GIVE_UP_AFTER_MS = 12 * 60 * 60 * 1000;
const NEVER_CONFIRMED = 'This refund was never confirmed. No money has moved, so try it again.';
const TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 30_000 };
const PROVIDER_REASONS: Partial<
  Record<string, 'requested_by_customer' | 'duplicate' | 'fraudulent'>
> = {
  REQUESTED_BY_CUSTOMER: 'requested_by_customer',
  DUPLICATE: 'duplicate',
  FRAUDULENT: 'fraudulent',
};

const itemsSchema = z.array(z.object({ orderItemId: z.uuid(), quantity: z.number().int() }));

type Outcome = { status: 'pending' | 'succeeded' | 'failed'; failureReason: string | null };
type LockedOrder = NonNullable<Awaited<ReturnType<OrdersRepository['lock']>>>;

export function capacityOf(lines: { poolIds: string[]; quantity: number }[]) {
  return lines.flatMap(({ poolIds, quantity }) => poolIds.map((poolId) => ({ poolId, quantity })));
}

/**
 * The second half of the saga in doc 07. The request, the webhook and the sweeper can all arrive
 * here, in any order and more than once. Each settles against the provider's answer, asked of the
 * provider and account the order was paid through, and only the first to change a refund's status
 * does anything.
 */
@Injectable()
export class RefundSettlement {
  private readonly logger = new Logger(RefundSettlement.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly refunds: RefundsRepository,
    private readonly orders: OrdersRepository,
    private readonly tickets: TicketsRepository,
    private readonly holds: HoldsService,
    private readonly redemptions: PromoRedemptionsRepository,
    private readonly providers: PaymentProviders,
    private readonly audit: AuditLog,
    private readonly cls: ClsService,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
    private readonly ledger: LedgerService,
  ) {}

  /** Keyed on the refund, so sending it again can't refund twice. */
  async submit(refund: Refund, payment: PaymentRef): Promise<void> {
    try {
      const { id, ...outcome } = await this.providers.get(payment.provider).createRefund(payment, {
        refundId: refund.id,
        amountMinor: refund.amountMinor,
        includesFee: refund.includeFees,
        reason: PROVIDER_REASONS[refund.reason] ?? null,
      });

      await this.refunds.setProviderId(refund.id, id);
      await this.settle(refund.id, outcome);
    } catch (error) {
      if (error instanceof RefundRefusedError) {
        await this.settle(refund.id, { status: 'failed', failureReason: error.message });
        return;
      }

      // It may or may not have reached the provider, so it stays pending for the sweeper to send
      // again.
      reportProblem(
        this.logger,
        { refundId: refund.id, err: error },
        'Refund not confirmed by its provider',
      );
    }
  }

  private async voidAndReturn(
    transaction: Prisma.TransactionClient,
    order: LockedOrder,
    refund: Refund,
  ) {
    const addOns = itemsSchema.parse(refund.items);
    const fromTickets = order.tickets.filter(({ id }) => refund.ticketIds.includes(id));
    const counts = new Map<string, number>();

    for (const { orderItemId } of fromTickets) {
      counts.set(orderItemId, (counts.get(orderItemId) ?? 0) + 1);
    }

    for (const { orderItemId, quantity } of addOns) {
      counts.set(orderItemId, (counts.get(orderItemId) ?? 0) + quantity);
    }

    await this.tickets.void(transaction, order.id, refund.ticketIds);
    await this.orders.refundItems(transaction, counts);

    const returned = capacityOf(
      order.items.flatMap(({ id, poolIds }) => {
        const quantity = counts.get(id);

        return quantity ? [{ poolIds, quantity }] : [];
      }),
    );

    // Money alone puts nothing back, and giving back nothing is refused (`normalizeHoldItems`).
    if (refund.returnToSale && returned.length > 0) {
      await this.holds.returnSold(transaction, refund.organizationId, returned);
    }
  }

  private async succeed(
    transaction: Prisma.TransactionClient,
    order: LockedOrder,
    refund: Refund,
    feeRefunded: number,
  ): Promise<void> {
    const now = this.clock.now();

    if (
      !(await this.refunds.finish(transaction, refund.id, 'PENDING', {
        status: 'SUCCEEDED',
        finishedAt: now,
      }))
    ) {
      return;
    }

    await this.voidAndReturn(transaction, order, refund);

    const after = await this.orders.readSettled(transaction, order.id);
    const refundedMinor = after.refundedMinor + refund.amountMinor;
    const status = refundedStatus({
      totalMinor: after.totalMinor,
      refundedMinor,
      items: after.items,
      tickets: after.tickets,
    });
    // Where Mela took the money, Mela decides its own fee's share and the organiser's ledger
    // carries the rest (decision 465). Stripe says what it gave back of an application fee.
    const collected = isCollectedByMela(order);
    const platformFeeRefundedMinor = collected
      ? feeGivenBack(order, { refundedAfterMinor: refundedMinor, includeFees: refund.includeFees })
      : feeRefunded;

    await this.orders.applyRefund(transaction, order.id, {
      refundedMinor,
      status,
      platformFeeRefundedMinor,
    });

    if (collected) {
      await this.ledger.recordRefund(transaction, {
        id: refund.id,
        organizationId: refund.organizationId,
        currency: refund.currency,
        orderId: order.id,
        amountMinor: refund.amountMinor,
        feeShareMinor: platformFeeRefundedMinor - order.platformFeeRefundedMinor,
        occurredAt: now,
      });
    }

    if (status === 'REFUNDED') {
      await this.redemptions.giveBack(transaction, refund.organizationId, order.checkoutId);
    }

    await this.orders.recordEvent(transaction, {
      order,
      type: 'REFUND_SUCCEEDED',
      data: { amountMinor: String(refund.amountMinor), status },
    });
    await writeOutboxEvent(transaction, ORDER_REFUNDED_TOPIC, { refundId: refund.id });
  }

  /** A provider can fail a refund after calling it a success, when the bank turns it down. */
  private async fail(
    transaction: Prisma.TransactionClient,
    order: LockedOrder,
    refund: Refund,
    failureReason: string | null,
  ): Promise<void> {
    const data = {
      status: 'FAILED' as const,
      finishedAt: this.clock.now(),
      failureReason: failureReason ?? 'The payment provider couldn’t return this money.',
    };
    const wasPending = await this.refunds.finish(transaction, refund.id, 'PENDING', data);
    const hadSucceeded =
      !wasPending && (await this.refunds.finish(transaction, refund.id, 'SUCCEEDED', data));

    if (!wasPending && !hadSucceeded) {
      return;
    }

    if (hadSucceeded) {
      // Tickets stay void, because their places may already be sold again.
      const refundedMinor = order.refundedMinor - refund.amountMinor;

      await this.orders.applyRefund(transaction, order.id, {
        refundedMinor,
        status: reversedStatus(refundedMinor),
      });
    }

    await this.audit.record(transaction, {
      organizationId: refund.organizationId,
      action: 'ORDER_REFUND_FAILED',
      targetId: order.id,
      targetLabel: order.code,
      after: {
        amountMinor: String(refund.amountMinor),
        currency: refund.currency,
        reason: data.failureReason,
      },
    });
    await this.orders.recordEvent(transaction, {
      order,
      type: 'REFUND_FAILED',
      data: { amountMinor: String(refund.amountMinor), reason: data.failureReason },
    });
  }

  async settle(refundId: string, { status, failureReason }: Outcome): Promise<void> {
    const refund = await this.refunds.find(refundId);

    if (!refund || status === 'pending' || refund.status === 'FAILED') {
      return;
    }

    if (status === 'succeeded' && refund.status !== 'PENDING') {
      return;
    }

    const feeRefunded = status === 'succeeded' ? await this.feeRefundedFor(refund) : 0;

    await this.cls.run(async () => {
      this.audit.enter(SYSTEM_ACTOR);

      await this.prisma.$transaction(async (transaction) => {
        const order = await this.orders.lock(transaction, refund.organizationId, refund.orderId);

        if (!order) {
          return;
        }

        if (status === 'succeeded') {
          await this.succeed(transaction, order, refund, feeRefunded);
        } else {
          await this.fail(transaction, order, refund, failureReason);
        }
      }, TRANSACTION_OPTIONS);
    });

    const { organizationId, eventId } = refund;

    this.live.publish(
      organizationId,
      { topic: 'orders', eventId },
      { topic: 'inventory', eventId },
      { topic: 'refunds', eventId },
    );
  }

  /** Read from the provider every time, so it's a total and repeating it can't add up wrongly. */
  private async feeRefundedFor(refund: Refund): Promise<number> {
    const order = await this.orders.find(refund.orderId);
    const payment = order && storedPayment(order);

    return payment ? this.providers.get(payment.provider).feeRefunded(payment) : 0;
  }

  /**
   * From a webhook, which says only that something changed, so the provider is asked what. The
   * report must name the provider and account the order was paid through, or it changes nothing.
   */
  async fromProvider(report: PaymentRef): Promise<void> {
    const refund = await this.refunds.findByProviderId(report.reference);
    const order = refund && (await this.orders.find(refund.orderId));
    const payment = order && storedPayment(order);

    // A refund made in the provider's own dashboard isn't ours, and a late payment's isn't either.
    if (!refund || !payment || placeOf(payment) !== placeOf(report)) {
      return;
    }

    await this.settle(
      refund.id,
      await this.providers.get(payment.provider).retrieveRefund(payment, report.reference),
    );
  }

  /**
   * Doc 07: the webhook may never come, and a request can die between two steps.
   *
   * Each refund is tried by itself. One that throws is logged and left for the next sweep, where
   * `markSwept` has put it behind every other, so it can never hold up another organiser's money.
   */
  async sweep(): Promise<void> {
    const now = this.clock.now();
    const before = new Date(now.getTime() - STALE_AFTER_MS);

    for (const refund of await this.refunds.stale(before)) {
      try {
        await this.refunds.markSwept(refund.id, now);
        await this.sweepOne(refund, now);
      } catch (error) {
        reportProblem(this.logger, { refundId: refund.id, err: error }, 'Refund sweep failed');
      }
    }
  }

  private async sweepOne(refund: Refund, now: Date): Promise<void> {
    const order = await this.orders.find(refund.orderId);
    const payment = order && storedPayment(order);

    if (!payment) {
      return;
    }

    if (refund.providerRefundId) {
      await this.settle(
        refund.id,
        await this.providers.get(payment.provider).retrieveRefund(payment, refund.providerRefundId),
      );
      return;
    }

    if (now.getTime() - refund.createdAt.getTime() > GIVE_UP_AFTER_MS) {
      await this.settle(refund.id, { status: 'failed', failureReason: NEVER_CONFIRMED });
      return;
    }

    await this.submit(refund, payment);
  }
}
