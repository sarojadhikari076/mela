import type { PriceResult } from '@mela/pricing';
import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { retryOnUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { reportProblem } from '#core/errors/report-problem.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { HoldsService, InsufficientCapacityError } from '../../inventory/index.js';
import { InvoiceIssuer } from '../../invoices/index.js';
import { newOrderCode, ORDER_PAID_TOPIC, OrdersRepository } from '../../orders/index.js';
import {
  PaymentProviders,
  toStoredPayment,
  type PaymentRef,
  type PaymentState,
} from '../../payments/index.js';
import { LedgerService } from '../../payouts/index.js';
import { PromoRedemptionsRepository } from '../../promotions/index.js';
import { parseItemAnswers, parseOrderAnswers, toOrderAnswer } from '../domain/checkout-answers.js';
import { parseAttendees } from '../domain/checkout-attendees.js';
import { feeScheduleOf, priceOf } from '../domain/checkout-price.js';
import { LATE_PAYMENT_REFUNDED_TOPIC, type LateRefundReason } from '../domain/checkout-topics.js';
import {
  CheckoutsRepository,
  type CheckoutRecord,
} from '../infrastructure/checkouts.repository.js';

const CODE_ATTEMPTS = 3;
/** Waiting for a pooled connection is normal in an on-sale rush (decision 061). */
const TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 30_000 };

/** What asking the provider about a payment led to. Only `completed` and `refunded` changed anything. */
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
    private readonly providers: PaymentProviders,
    private readonly redemptions: PromoRedemptionsRepository,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
    private readonly ledger: LedgerService,
    private readonly invoices: InvoiceIssuer,
  ) {}

  /**
   * Repeating this changes nothing, because only the first call finds the checkout unfinished.
   * True when this call wrote the order.
   */
  async complete(record: CheckoutRecord, payment: PaymentRef | null): Promise<boolean> {
    return retryOnUniqueViolation(CODE_ATTEMPTS, () => this.writeOrder(record, payment));
  }

  private async writeOrder(record: CheckoutRecord, payment: PaymentRef | null): Promise<boolean> {
    const { id, organizationId, eventId, firstName, lastName, email, phone } = record;
    const { addressLine1, addressLine2, city, postcode, country } = record;
    const { currency, feeMode, vatRateBp, items, promoCode, promoCodeId, language } = record;
    const price = priceOf(record);
    const schedule = feeScheduleOf(record);
    const phoneProof = proofOf(record, price);
    const stored = toStoredPayment(payment);
    const paidAt = this.clock.now();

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
        ...phoneProof,
        sendEmail: email !== '',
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
        messageFeeMinor: price.messageFeeMinor,
        currency,
        feeMode,
        vatRateBp,
        pricingVersion: price.pricingVersion,
        // The schedule it was charged on, which is the one its checkout opened on (decision 495).
        feePercentBp: schedule.percentBp,
        feeFixedMinor: schedule.fixedMinor,
        feeCapMinor: schedule.capMinor,
        language,
        ...stored,
        paidAt,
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
      // What Mela now owes the organiser, if Mela took the money (decision 463).
      await this.ledger.recordPaidOrder(transaction, {
        id: orderId,
        organizationId,
        kind: 'SALE',
        currency,
        totalMinor: price.totalMinor,
        platformFeeMinor: price.platformFeeMinor,
        ...stored,
        paidAt,
      });
      // The buyer's invoice, last: its number's row stays locked until this commits (468).
      await this.invoices.issueFor(transaction, orderId);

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
   * The provider is asked, whatever said the payment happened. That stops an old or misrouted
   * report, and makes the webhook, the confirmation page and reconciliation safe to race.
   */
  async fromPayment(payment: PaymentRef): Promise<PaymentOutcome> {
    const record = await this.checkouts.findByPayment(payment);

    if (!record || record.status === 'COMPLETED' || record.status === 'REFUNDED') {
      return 'ignored';
    }

    return this.cls.run(async (): Promise<PaymentOutcome> => {
      this.tenant.enter(record.organizationId);

      // The checkout keeps the account its payment was made on, so a report naming any other,
      // misrouted or forged, changes nothing.
      if (record.paymentAccountId !== payment.accountId) {
        reportProblem(this.logger, payment, 'Payment came from the wrong account');
        return 'ignored';
      }

      const state = await this.providers.get(payment.provider).retrievePayment(payment);

      if (!state.isPaid) {
        return 'unpaid';
      }

      // Claimed for a refund by a call that stopped before finishing it: finish it.
      if (record.status === 'REFUNDING') {
        return this.giveBack(record, payment, state, 'NOT_ISSUED');
      }

      if (state.checkoutId !== null && state.checkoutId !== record.id) {
        reportProblem(this.logger, payment, 'Payment names another checkout');
        return 'ignored';
      }

      // Money on its way back means no order, whoever sent it. Most often it is this method, run
      // before and stopped between refunding and saying so; an order written now would be free.
      if (state.refundedMinor > 0) {
        return this.giveBack(record, payment, state, 'NOT_ISSUED');
      }

      // Checks on both writes keep the two in step, so this is a defect, and the buyer is owed.
      if (state.amountMinor !== priceOf(record).totalMinor) {
        reportProblem(this.logger, payment, "Payment doesn't match its checkout's price");
        return this.giveBack(record, payment, state, 'NOT_ISSUED');
      }

      try {
        return (await this.complete(record, payment)) ? 'completed' : 'ignored';
      } catch (error) {
        if (!(error instanceof InsufficientCapacityError)) {
          throw error;
        }

        // Doc 07: paid after the hold ended, and the tickets have since gone.
        return this.giveBack(record, payment, state, 'SOLD_OUT');
      }
    });
  }

  /**
   * A paid checkout that can't become an order (decision 732). Claimed first, so a call completing
   * it in parallel either wins, and this one gives nothing back, or finds it claimed and writes no
   * order. Then refunded, then marked: a crash after the claim leaves a `REFUNDING` checkout, which
   * reconciliation finds and finishes, so the money is never kept with nothing left to look at it.
   *
   * eSewa can't send money back, so what it took is owed instead: marked, and support asked to send
   * it back by hand from eSewa's portal, in the same transaction, so it can't be forgotten.
   */
  private async giveBack(
    record: CheckoutRecord,
    payment: PaymentRef,
    state: PaymentState,
    reason: LateRefundReason,
  ): Promise<'refunded' | 'ignored'> {
    if (!(await this.checkouts.claimForRefund(record.organizationId, record.id))) {
      return 'ignored';
    }

    const provider = this.providers.get(payment.provider);
    const isOwed = state.refundedMinor < state.amountMinor;
    const byHand = isOwed && !provider.sendsRefunds;

    if (isOwed && provider.sendsRefunds) {
      await provider.refundPayment(payment);
    }

    if (byHand) {
      this.logger.warn(payment, 'A payment that cannot become an order is owed back by hand');
    }

    await this.prisma.$transaction(async (transaction) => {
      if (await this.checkouts.markRefunded(transaction, record.organizationId, record.id)) {
        // Kept while the payment could still become an order (`ExpiredCheckoutsHandler`).
        await this.redemptions.releaseWith(transaction, record.organizationId, record.id);
        await writeOutboxEvent(transaction, LATE_PAYMENT_REFUNDED_TOPIC, {
          checkoutId: record.id,
          amountMinor: state.amountMinor,
          reason,
          byHand,
        });
      }
    });
    await this.holds.release(record.id);

    return 'refunded';
  }
}

/**
 * A number counts only if it was proved, and only on an order the buyer paid its message fee on,
 * so an order never texts a number nobody proved, nor one nobody paid to text (decision 453).
 */
function proofOf({ phoneChannel, phoneVerifiedAt }: CheckoutRecord, price: PriceResult) {
  const isProved = phoneChannel !== null && phoneVerifiedAt !== null && price.messageFeeMinor > 0;

  return isProved
    ? { phoneChannel, phoneVerifiedAt }
    : { phoneChannel: null, phoneVerifiedAt: null };
}
