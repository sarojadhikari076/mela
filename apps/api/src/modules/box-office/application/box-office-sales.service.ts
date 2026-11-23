import {
  DEFAULT_LANGUAGE,
  DOOR_PAYMENTS,
  toCurrencyCode,
  type BoxOfficeSale,
  type BoxOfficeSaleInput,
  type EventView,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import type { FeeSchedule } from '@mela/pricing';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { AuditLog } from '#core/audit/audit-log.js';
import { EnvService } from '#core/config/env.service.js';
import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { RequestKeyReusedError } from '#core/errors/request-key-reused-error.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { BasketService } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HoldsService } from '../../inventory/index.js';
import { InvoiceIssuer } from '../../invoices/index.js';
import { newOrderCode, ORDER_PAID_TOPIC, OrdersRepository, signOrder } from '../../orders/index.js';
import { OrganizationsService } from '../../organizations/index.js';
import { LedgerService } from '../../payouts/index.js';
import {
  FeatureGate,
  OrganizationLimits,
  OrganizationPolicies,
} from '../../platform-settings/index.js';
import { TicketIssuer, TicketQrs } from '../../ticketing/index.js';
import { AllocationSoldOutError, BoxOfficeClosedError } from '../domain/box-office-errors.js';
import { isSameSale, planDoorSale, priceDoorSale, type DoorLine } from '../domain/door-sale.js';
import { AllocationsRepository } from '../infrastructure/allocations.repository.js';
import { BoxOfficeOrdersRepository } from '../infrastructure/box-office-orders.repository.js';

import { BoxOfficeBuyers, type DoorBuyer } from './box-office-buyers.js';

/** An order code can clash, very rarely, and then the whole sale is tried again. */
const CODE_ATTEMPTS = 3;
const TRANSACTION_OPTIONS = { maxWait: 5_000, timeout: 10_000 };

/**
 * A sale at the box office (doc 07, "Box office", decision 456): the same tickets, prices, fees,
 * order and tickets as checkout, paid at the door. Online only, because capacity is decided here,
 * in one transaction with the order; and idempotent by the device's key, because a gate's
 * connection drops just as a seller presses the button.
 */
@Injectable()
export class BoxOfficeSales {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly catalog: BasketService,
    private readonly holds: HoldsService,
    private readonly orders: OrdersRepository,
    private readonly saleOrders: BoxOfficeOrdersRepository,
    private readonly allocations: AllocationsRepository,
    private readonly organizations: OrganizationsService,
    private readonly policies: OrganizationPolicies,
    private readonly limits: OrganizationLimits,
    private readonly features: FeatureGate,
    private readonly buyers: BoxOfficeBuyers,
    private readonly issuer: TicketIssuer,
    private readonly qrs: TicketQrs,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly live: LivePublisher,
    private readonly env: EnvService,
    private readonly clock: Clock,
    private readonly ledger: LedgerService,
    private readonly invoices: InvoiceIssuer,
  ) {}

  async sell(eventId: string, input: BoxOfficeSaleInput): Promise<BoxOfficeSale> {
    const earlier = await this.earlierSale(eventId, input);

    if (earlier) {
      return earlier;
    }

    const event = await this.openEvent(eventId);
    const { userId, role } = this.tenant.member;
    const [tickets, allocations, { vatRateBp }, terms] = await Promise.all([
      this.catalog.boxOfficeTickets(eventId),
      this.allocations.forSeller(eventId, userId),
      this.organizations.vatSettings(),
      this.policies.chargeTermsFor(this.tenant.organizationId, event.currency),
    ]);
    const lines = planDoorSale(input.lines, tickets, allocations, role !== 'seller');
    const price = (textedTo: string | null) =>
      priceDoorSale({
        lines,
        currency: event.currency,
        feeMode: event.feeMode,
        vatRateBp,
        textedTo,
        terms,
      });
    const buyer = this.buyers.read(input.buyer, price(null).totalMinor);
    const priced = price(buyer.textedTo);

    // Decision 497: past the organisation's texts for today, staff sell with email or a printout.
    if (buyer.textedTo !== null) {
      await this.features.assertOn(this.tenant.organizationId, 'sms');
      await this.limits.assertDailyRoom(this.tenant.organizationId, 'smsPerDay');
    }

    for (let attempt = 1; ; attempt += 1) {
      try {
        const orderId = await this.prisma.$transaction(
          (transaction) =>
            this.write(transaction, {
              event,
              input,
              lines,
              buyer,
              price: priced,
              vatRateBp,
              fee: terms.fee,
            }),
          TRANSACTION_OPTIONS,
        );

        return await this.finish(orderId, event.id);
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }

        // Another request with the same key got there first: that sale is this one.
        const raced = await this.earlierSale(eventId, input);

        if (raced) {
          return raced;
        }

        if (attempt === CODE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  /**
   * The sale a key already made, or null. A key names one sale (decision 1057): the same event,
   * tickets and way of paying give the sale back, and anything else is refused, so an edited cart
   * is never answered with the first one's receipt.
   */
  private async earlierSale(
    eventId: string,
    { key, lines, payment }: BoxOfficeSaleInput,
  ): Promise<BoxOfficeSale | null> {
    const earlier = await this.saleOrders.findByKey(this.tenant.organizationId, key);

    if (!earlier) {
      return null;
    }

    if (earlier.eventId !== eventId || !isSameSale(earlier, { lines, payment })) {
      throw new RequestKeyReusedError();
    }

    return this.saleOf(earlier.id);
  }

  private async openEvent(eventId: string): Promise<EventView> {
    const event = await this.events.find(eventId);

    if (event.status !== 'PUBLISHED' || Date.parse(event.endsAt) <= this.clock.now().getTime()) {
      throw new BoxOfficeClosedError();
    }

    return event;
  }

  /** Places, order, timeline and outbox, in the one transaction that decides the sale. */
  private async write(transaction: Prisma.TransactionClient, sale: SaleToWrite): Promise<string> {
    const { event, input, lines, buyer, price, vatRateBp, fee } = sale;
    const { organizationId } = this.tenant;
    const { userId } = this.tenant.member;

    // Allocations, then pools, each in id order: the order a change to an allocation takes them
    // in, so a sale and a change can't each wait on a row the other holds.
    const fromAllocations = lines
      .flatMap(({ allocation, quantity }) => (allocation ? [{ id: allocation.id, quantity }] : []))
      .sort((a, b) => (a.id < b.id ? -1 : 1));

    for (const { id, quantity } of fromAllocations) {
      if (!(await this.allocations.recordSale(transaction, id, quantity))) {
        throw new AllocationSoldOutError();
      }
    }

    await this.holds.sellAtBoxOffice(
      transaction,
      organizationId,
      lines.flatMap(({ ticket, quantity, allocation }) =>
        ticket.poolIds.map((poolId) => ({ poolId, quantity, fromAllocation: allocation !== null })),
      ),
    );

    const allocationIds = new Set(fromAllocations.map(({ id }) => id));
    const paidAt = this.clock.now();
    const orderId = await this.orders.create(transaction, {
      kind: 'BOX_OFFICE',
      organizationId,
      eventId: event.id,
      checkoutId: null,
      code: newOrderCode(),
      firstName: buyer.firstName,
      lastName: buyer.lastName,
      email: buyer.email,
      phone: buyer.phone,
      phoneChannel: buyer.textedTo === null ? null : 'SMS',
      sendEmail: buyer.email !== '',
      subtotalMinor: price.subtotalMinor,
      discountMinor: price.discountMinor,
      buyerFeeMinor: price.buyerFeeMinor,
      vatMinor: price.vatMinor,
      totalMinor: price.totalMinor,
      platformFeeMinor: price.platformFeeMinor,
      messageFeeMinor: price.messageFeeMinor,
      currency: event.currency,
      feeMode: event.feeMode,
      vatRateBp,
      pricingVersion: price.pricingVersion,
      feePercentBp: fee.percentBp,
      feeFixedMinor: fee.fixedMinor,
      feeCapMinor: fee.capMinor,
      language: input.language ?? DEFAULT_LANGUAGE,
      paidAt,
      boxOfficeKey: input.key,
      soldById: userId,
      doorPayment: input.payment,
      // Named only when the whole sale came out of one allocation.
      allocationId: allocationIds.size === 1 ? [...allocationIds][0] : null,
      items: lines.map(({ ticket, quantity }, index) => ({
        ticketTypeId: ticket.id,
        nameSnapshot: ticket.name,
        itemType: ticket.itemType,
        choiceNames: [],
        poolIds: ticket.poolIds,
        unitPriceMinor: ticket.priceMinor,
        quantity,
        discountMinor: 0,
        buyerFeeMinor: price.lines[index]?.buyerFeeMinor ?? 0,
        vatRateBp,
        answers: [],
        attendees: [],
      })),
      answers: [],
    });

    await this.orders.recordEvent(transaction, {
      order: { id: orderId, organizationId },
      type: 'SOLD_AT_BOX_OFFICE',
      actorName: this.audit.actorName,
      data: { payment: input.payment, totalMinor: String(price.totalMinor) },
    });
    // Emails or texts the tickets, as for any paid order. They are issued below already.
    await writeOutboxEvent(transaction, ORDER_PAID_TOPIC, { orderId });
    // The organiser holds the money, so Mela's fee on it is owed to Mela (decisions 456, 463).
    await this.ledger.recordPaidOrder(transaction, {
      id: orderId,
      organizationId,
      kind: 'BOX_OFFICE',
      currency: event.currency,
      totalMinor: price.totalMinor,
      platformFeeMinor: price.platformFeeMinor,
      paymentProvider: null,
      paymentAccountId: null,
      paidAt,
    });
    // Nepal asks for an invoice for cash sales too, issued as the sale is made (decision 468).
    await this.invoices.issueFor(transaction, orderId);

    return orderId;
  }

  /**
   * Issued straight after the commit, so the seller can show the QR at once; the outbox handler
   * issues them too, which changes nothing, if this process stops first.
   */
  private async finish(orderId: string, eventId: string): Promise<BoxOfficeSale> {
    const order = await this.orders.find(orderId);

    if (order) {
      await this.issuer.issue(order);
    }

    this.live.publish(
      this.tenant.organizationId,
      { topic: 'orders', eventId },
      { topic: 'inventory', eventId },
    );

    return this.saleOf(orderId);
  }

  private async saleOf(orderId: string): Promise<BoxOfficeSale> {
    const order = await this.orders.find(orderId);

    if (!order?.doorPayment) {
      throw new BoxOfficeClosedError();
    }

    return {
      orderId: order.id,
      orderCode: order.code,
      orderToken: signOrder(order.id, this.env.get('TICKET_SIGNING_SECRET')),
      total: { amountMinor: order.totalMinor, currency: toCurrencyCode(order.currency) },
      payment: z.enum(DOOR_PAYMENTS).parse(order.doorPayment),
      tickets: await this.qrs.forOrder(order.id),
      isEmailed: order.sendEmail,
      isTexted: order.phoneChannel !== null,
    };
  }
}

type SaleToWrite = {
  event: EventView;
  input: BoxOfficeSaleInput;
  lines: DoorLine[];
  buyer: DoorBuyer;
  price: ReturnType<typeof priceDoorSale>;
  vatRateBp: number;
  fee: FeeSchedule;
};
