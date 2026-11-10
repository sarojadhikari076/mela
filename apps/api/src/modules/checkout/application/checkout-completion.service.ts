import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { HoldsService, InsufficientCapacityError } from '../../inventory/index.js';
import { newOrderCode, ORDER_PAID_TOPIC, OrdersRepository } from '../../orders/index.js';
import {
  PaymentAccountsRepository,
  PaymentGateway,
  type PaymentState,
} from '../../payments/index.js';
import { PromoRedemptionsRepository } from '../../promotions/index.js';
import { parseItemAnswers, parseOrderAnswers, toOrderAnswer } from '../domain/checkout-answers.js';
import { parseAttendees } from '../domain/checkout-attendees.js';
import { priceOf } from '../domain/checkout-price.js';
import { LATE_PAYMENT_REFUNDED_TOPIC, type LateRefundReason } from '../domain/checkout-topics.js';
import {
  CheckoutsRepository,
  type CheckoutRecord,
} from '../infrastructure/checkouts.repository.js';

const CODE_ATTEMPTS = 3;
const SUCCEEDED = 'succeeded';
/** Waiting for a pooled connection is normal in an on-sale rush (decision 061). */
const TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 30_000 };

type Payment = { paymentIntentId: string; stripeAccountId: string };

/** What asking Stripe about a payment led to. Only `completed` and `refunded` changed anything. */
export type PaymentOutcome = 'completed' | 'refunded' | 'unpaid' | 'ignored';

/** Turns a checkout into an order. Doc 07: holds to sold, order and outbox in one transaction. */
@Injectable()
export class CheckoutCompletion {
  private readonly logger = new Logger(CheckoutCompletion.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly checkouts: CheckoutsRepository,
    private readonly holds: HoldsService,
    private readonly orders: OrdersRepository,
    private readonly accounts: PaymentAccountsRepository,
    private readonly gateway: PaymentGateway,
    private readonly redemptions: PromoRedemptionsRepository,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
  ) {}

  /**
   * Repeating this changes nothing, because only the first call finds the checkout unfinished.
   * True when this call wrote the order.
   */
  async complete(record: CheckoutRecord, payment: Payment | null): Promise<boolean> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.writeOrder(record, payment);
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === CODE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  private async writeOrder(record: CheckoutRecord, payment: Payment | null): Promise<boolean> {
    const { id, organizationId, eventId, firstName, lastName, email, phone } = record;
    const { addressLine1, addressLine2, city, postcode, country } = record;
    const { currency, feeMode, vatRateBp, items, promoCode, promoCodeId } = record;
    const price = priceOf(record);

    const written = await this.prisma.$transaction(async (transaction) => {
      if (!(await this.checkouts.finish(transaction, organizationId, id))) {
        return false;
      }

      await this.holds.convert(transaction, id);

      const orderId = await this.orders.create(transaction, {
        organizationId,
        eventId,
        checkoutId: id,
        code: newOrderCode(),
        firstName,
        lastName,
        email,
        phone,
        addressLine1,
        addressLine2,
        city,
        postcode,
        country,
        subtotalMinor: price.subtotalMinor,
        discountMinor: price.discountMinor,
        promoCode,
        buyerFeeMinor: price.buyerFeeMinor,
        vatMinor: price.vatMinor,
        totalMinor: price.totalMinor,
        platformFeeMinor: price.platformFeeMinor,
        currency,
        feeMode,
        vatRateBp,
        pricingVersion: price.pricingVersion,
        paymentIntentId: payment?.paymentIntentId ?? null,
        stripeAccountId: payment?.stripeAccountId ?? null,
        paidAt: this.clock.now(),
        items: items.map((item, index) => ({
          ticketTypeId: item.ticketTypeId,
          nameSnapshot: item.name,
          itemType: item.itemType,
          choiceNames: item.choiceNames,
          poolIds: item.poolIds,
          unitPriceMinor: item.unitPriceMinor,
          quantity: item.quantity,
          discountMinor: price.lines[index]?.discountMinor ?? 0,
          buyerFeeMinor: price.lines[index]?.buyerFeeMinor ?? 0,
          vatRateBp,
          answers: parseItemAnswers(item.answers).map(toOrderAnswer),
          attendees: parseAttendees(item.attendees),
        })),
        answers: parseOrderAnswers(record.orderAnswers).map(toOrderAnswer),
      });

      await this.orders.recordEvent(transaction, {
        order: { id: orderId, organizationId },
        type: 'ORDER_PLACED',
        actorName: `${firstName} ${lastName}`,
        data: {
          totalMinor: String(price.totalMinor),
          ...(promoCode && { promoCode }),
        },
      });
      // In the order's own transaction, which is what stops a paid order with no ticket email.
      await writeOutboxEvent(transaction, ORDER_PAID_TOPIC, { orderId });
      await this.redemptions.confirm(transaction, organizationId, id, promoCodeId);

      return true;
    }, TRANSACTION_OPTIONS);

    if (written) {
      this.live.publish(
        organizationId,
        { topic: 'orders', eventId },
        { topic: 'inventory', eventId },
      );
    }

    return written;
  }

  /**
   * Stripe is asked, whatever said the payment happened. That stops an old or misrouted event, and
   * makes the webhook and the confirmation page safe to race each other.
   */
  async fromPayment({ paymentIntentId, stripeAccountId }: Payment): Promise<PaymentOutcome> {
    const record = await this.checkouts.findByPaymentIntent(paymentIntentId);

    if (!record || record.status === 'COMPLETED' || record.status === 'REFUNDED') {
      return 'ignored';
    }

    return this.cls.run(async (): Promise<PaymentOutcome> => {
      this.tenant.enter(record.organizationId);

      const account = await this.accounts.findByOrganization(record.organizationId);

      if (account?.stripeAccountId !== stripeAccountId) {
        this.logger.error({ paymentIntentId }, 'Payment came from the wrong connected account');
        return 'ignored';
      }

      const payment = await this.gateway.retrievePayment(stripeAccountId, paymentIntentId);

      if (payment.status !== SUCCEEDED) {
        return 'unpaid';
      }

      if (payment.checkoutId !== record.id) {
        this.logger.error({ paymentIntentId }, 'Payment names another checkout');
        return 'ignored';
      }

      // Money on its way back means no order, whoever sent it. Most often it is this method, run
      // before and stopped between refunding and saying so; an order written now would be free.
      if (payment.refundedMinor > 0) {
        return this.giveBack(record, payment, stripeAccountId, 'NOT_ISSUED');
      }

      // Checks on both writes keep the two in step, so this is a defect, and the buyer is owed.
      if (payment.amountMinor !== priceOf(record).totalMinor) {
        this.logger.error({ paymentIntentId }, "Payment doesn't match its checkout's price");
        return this.giveBack(record, payment, stripeAccountId, 'NOT_ISSUED');
      }

      try {
        return (await this.complete(record, { paymentIntentId, stripeAccountId }))
          ? 'completed'
          : 'ignored';
      } catch (error) {
        if (!(error instanceof InsufficientCapacityError)) {
          throw error;
        }

        // Doc 07: paid after the hold ended, and the tickets have since gone.
        return this.giveBack(record, payment, stripeAccountId, 'SOLD_OUT');
      }
    });
  }

  /**
   * A paid checkout that can't become an order. Refunded before it is marked, because a crash
   * between the two leaves a payment Stripe reports as refunded, which the next call finishes.
   * Marked first, a crash would leave the money kept and nothing left to look at it.
   */
  private async giveBack(
    record: CheckoutRecord,
    payment: PaymentState,
    stripeAccountId: string,
    reason: LateRefundReason,
  ): Promise<'refunded'> {
    if (payment.refundedMinor < payment.amountMinor) {
      await this.gateway.refundPayment(stripeAccountId, payment.id);
    }

    await this.prisma.$transaction(async (transaction) => {
      if (await this.checkouts.markRefunded(transaction, record.organizationId, record.id)) {
        await writeOutboxEvent(transaction, LATE_PAYMENT_REFUNDED_TOPIC, {
          checkoutId: record.id,
          amountMinor: payment.amountMinor,
          reason,
        });
      }
    });
    await this.holds.release(record.id);

    return 'refunded';
  }
}
