import type {
  CancelOrder,
  CreateRefund,
  Refund as RefundView,
  RefundQuote,
  RefundSelection,
} from '@mela/contracts';
import { isUuid, SUPPORTED_CURRENCIES } from '@mela/contracts';
import type { Prisma, Refund } from '@mela/db';
import { inCurrency } from '@mela/pricing';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { AuditLog } from '#core/audit/audit-log.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { HoldsService } from '../../inventory/index.js';
import { OrderNotFoundError, OrdersRepository, toRefundView } from '../../orders/index.js';
import { PaymentProviders, refundsThrough, storedPayment } from '../../payments/index.js';
import { LedgerService } from '../../payouts/index.js';
import { PromoRedemptionsRepository } from '../../promotions/index.js';
import { TicketsRepository } from '../../ticketing/index.js';
import {
  OrderNotCancellableError,
  OrderNotRefundableError,
  TicketAlreadyUsedError,
} from '../domain/refund-errors.js';
import { quoteRefund, type QuoteOrder } from '../domain/refund-quote.js';
import { RefundsRepository } from '../infrastructure/refunds.repository.js';

import { capacityOf, RefundSettlement } from './refund-settlement.service.js';

export const ORDER_CANCELLED_TOPIC = 'order.cancelled';

const REFUNDABLE = new Set(['PAID', 'PARTIALLY_REFUNDED']);
const TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 30_000 };
const itemsSchema = z.array(z.object({ orderItemId: z.uuid(), quantity: z.number().int() }));
const currencySchema = z.enum(SUPPORTED_CURRENCIES);

export type RefundRunLink = { id: string; attempt: number };

type LockedOrder = NonNullable<Awaited<ReturnType<OrdersRepository['lock']>>>;

const toQuoteOrder = (order: LockedOrder): QuoteOrder => ({
  ...order,
  pending: order.refunds.map(({ amountMinor, ticketIds, items }) => ({
    amountMinor,
    ticketIds,
    items: itemsSchema.parse(items),
  })),
});

/** The first half of the saga in doc 07: a row saying what's owed, before the provider hears. */
@Injectable()
export class RefundsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersRepository,
    private readonly tickets: TicketsRepository,
    private readonly holds: HoldsService,
    private readonly redemptions: PromoRedemptionsRepository,
    private readonly settlement: RefundSettlement,
    private readonly refunds: RefundsRepository,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
    private readonly ledger: LedgerService,
    private readonly providers: PaymentProviders,
  ) {}

  private async lock(transaction: Prisma.TransactionClient, id: string) {
    const order = isUuid(id)
      ? await this.orders.lock(transaction, this.tenant.organizationId, id)
      : null;

    if (!order) {
      throw new OrderNotFoundError();
    }

    return order;
  }

  private refundableOrThrow(order: LockedOrder): void {
    if (!REFUNDABLE.has(order.status)) {
      throw new OrderNotRefundableError('It has already been refunded or cancelled.');
    }

    if (!storedPayment(order)) {
      throw new OrderNotRefundableError(
        'Nothing was paid for it online. To take the tickets back, cancel the order.',
      );
    }

    if (!refundsThrough(order.paymentProvider)) {
      throw new OrderNotRefundableError(
        "It wasn't paid through a provider Mela can refund through. To take the tickets back, cancel the order.",
      );
    }
  }

  /** Doc 07. Money with no tickets attached is not affected, so an amount needs no override. */
  private refuseScanned(
    order: LockedOrder,
    ticketIds: readonly string[],
    overrideScanned: boolean,
  ): void {
    const isUsed = order.tickets.some(
      ({ id, scans }) => ticketIds.includes(id) && scans.length > 0,
    );

    if (isUsed && !overrideScanned) {
      throw new TicketAlreadyUsedError();
    }
  }

  async quote(orderId: string, selection: RefundSelection): Promise<RefundQuote> {
    const { quote, currency } = await this.prisma.$transaction(async (transaction) => {
      const order = await this.lock(transaction, orderId);

      this.refundableOrThrow(order);

      return { quote: quoteRefund(toQuoteOrder(order), selection), currency: order.currency };
    }, TRANSACTION_OPTIONS);
    const money = inCurrency(currencySchema.parse(currency));

    return { amount: money(quote.amountMinor), maximum: money(quote.maximumMinor) };
  }

  private async open(
    orderId: string,
    { clientKey, reason, overrideScanned, ...selection }: CreateRefund,
    run: RefundRunLink | null,
  ): Promise<{ refund: Refund; isNew: boolean; order: LockedOrder }> {
    return this.prisma.$transaction(async (transaction) => {
      const order = await this.lock(transaction, orderId);
      const repeated = await transaction.refund.findUnique({
        where: { orderId_clientKey: { orderId, clientKey } },
      });

      if (repeated) {
        return { refund: repeated, isNew: false, order };
      }

      this.refundableOrThrow(order);

      const { amountMinor, ticketIds, items } = quoteRefund(toQuoteOrder(order), selection);

      if (amountMinor <= 0) {
        throw new OrderNotRefundableError('There is no money left to refund on that choice.');
      }

      this.refuseScanned(order, ticketIds, overrideScanned);

      const pendingMinor = order.refunds.reduce((sum, pending) => sum + pending.amountMinor, 0);
      // A person sends what the provider's own call can't (decision 465), so it isn't submitted.
      const provider = storedPayment(order)?.provider;
      const byHand =
        provider !== undefined &&
        !this.providers.get(provider).sendsRefund({
          amountMinor,
          totalMinor: order.totalMinor,
          refundedMinor: order.refundedMinor + pendingMinor,
        });
      const refund = await transaction.refund.create({
        data: {
          organizationId: order.organizationId,
          eventId: order.eventId,
          orderId,
          clientKey,
          kind: selection.kind,
          reason,
          amountMinor,
          currency: order.currency,
          // Money only, so tickets stay valid and nothing goes back on sale. Doc 07.
          includeFees: selection.kind !== 'AMOUNT' && selection.includeFees,
          returnToSale: selection.kind !== 'AMOUNT' && selection.returnToSale,
          ticketIds,
          items,
          actorName: this.audit.actorName,
          runId: run?.id ?? null,
          runAttempt: run?.attempt ?? null,
          byHand,
        },
      });

      await this.audit.record(transaction, {
        organizationId: order.organizationId,
        action: 'ORDER_REFUNDED',
        targetId: orderId,
        targetLabel: order.code,
        after: {
          amountMinor: String(amountMinor),
          currency: order.currency,
          kind: selection.kind,
          reason,
        },
      });
      await this.orders.recordEvent(transaction, {
        order,
        type: 'REFUND_REQUESTED',
        data: { amountMinor: String(amountMinor), kind: selection.kind, reason },
      });

      return { refund, isNew: true, order };
    }, TRANSACTION_OPTIONS);
  }

  /** The provider is called outside the transaction, so a slow answer doesn't hold the order's lock. */
  async request(
    orderId: string,
    input: CreateRefund,
    run: RefundRunLink | null = null,
  ): Promise<RefundView> {
    const { refund, isNew, order } = await this.open(orderId, input, run);
    const payment = storedPayment(order);

    if (isNew) {
      this.live.publish(order.organizationId, { topic: 'orders', eventId: order.eventId });
    }

    if (isNew && payment && !refund.byHand) {
      await this.settlement.submit(refund, payment);
    }

    return toRefundView((await this.refunds.find(refund.id)) ?? refund);
  }

  /**
   * Doc 06 only lets a paid order be cancelled. No money moves: cancelling takes tickets back, and
   * a refund is how money is returned. A partly refunded order goes on to a full refund instead.
   */
  async cancel(orderId: string, { returnToSale, overrideScanned }: CancelOrder): Promise<void> {
    const { organizationId, eventId } = await this.prisma.$transaction(async (transaction) => {
      const order = await this.lock(transaction, orderId);

      if (order.kind === 'GUEST') {
        throw new OrderNotCancellableError('Take a guest off from the event’s Guest list.');
      }

      if (order.status !== 'PAID') {
        throw new OrderNotCancellableError('Only an order that is fully paid can be cancelled.');
      }

      if (order.refunds.length > 0) {
        throw new OrderNotCancellableError('A refund on this order is still in progress.');
      }

      this.refuseScanned(
        order,
        order.tickets.map(({ id }) => id),
        overrideScanned,
      );

      await this.tickets.void(transaction, order.id);

      if (returnToSale) {
        await this.holds.returnSold(transaction, order.organizationId, capacityOf(order.items));
      }

      await this.redemptions.giveBack(transaction, order.organizationId, order.checkoutId);

      const cancelledAt = this.clock.now();

      await this.orders.markCancelled(transaction, order.id, cancelledAt);
      // A door sale's cash goes back by hand, and Mela's fee on it with it (decision 463).
      await this.ledger.recordCancelledOrder(transaction, order, cancelledAt);
      await writeOutboxEvent(transaction, ORDER_CANCELLED_TOPIC, { orderId: order.id });
      await this.audit.record(transaction, {
        organizationId: order.organizationId,
        action: 'ORDER_CANCELLED',
        targetId: order.id,
        targetLabel: order.code,
        after: { returnToSale: String(returnToSale) },
      });
      await this.orders.recordEvent(transaction, {
        order,
        type: 'ORDER_CANCELLED',
        data: { returnToSale: String(returnToSale) },
      });

      return order;
    }, TRANSACTION_OPTIONS);

    this.live.publish(
      organizationId,
      { topic: 'orders', eventId },
      { topic: 'inventory', eventId },
    );
  }
}
