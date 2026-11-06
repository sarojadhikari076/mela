import { Injectable } from '@nestjs/common';
import { isUuid, type EventView, type GuestInput } from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';
import { PRICING_VERSION } from '@ticketpulse/pricing';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { BasketService, type GuestTicketOption } from '../../catalog/index.js';
import { EventsService } from '../../events/index.js';
import { HoldsService } from '../../inventory/index.js';
import {
  GuestOrdersRepository,
  newOrderCode,
  ORDER_PAID_TOPIC,
  OrdersRepository,
  type GuestOrderRecord,
} from '../../orders/index.js';
import { TicketIssuer } from '../../ticketing/index.js';
import {
  GuestListClosedError,
  GuestNotFoundError,
  GuestTicketNotAllowedError,
} from '../domain/guest-errors.js';

const CODE_ATTEMPTS = 3;
const CLOSED_STATUSES = new Set(['CANCELLED', 'ARCHIVED']);

/** A large upload writes a few thousand rows in one transaction, so it gets longer than a sale. */
export const GUEST_TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 120_000 };

export type NewGuest = Pick<
  GuestInput,
  'firstName' | 'lastName' | 'email' | 'note' | 'quantity'
> & {
  ticket: GuestTicketOption;
};

type InsertArgs = { sendEmail: boolean; guestImportId: string | null };

/**
 * What adding one guest and importing a thousand both need. Doc 07: a guest is an order nobody
 * paid for. It takes its places like a sale, through the same conditional update, and its tickets
 * come from the same code, so the door can't tell them apart. Nothing here counts as a sale
 * (decision 237).
 *
 * `GuestsService` and `GuestImportsService` share this rather than each having their own copy,
 * which is how the two used to drift.
 */
@Injectable()
export class GuestWriter {
  constructor(
    private readonly guestOrders: GuestOrdersRepository,
    private readonly orders: OrdersRepository,
    private readonly issuer: TicketIssuer,
    private readonly holds: HoldsService,
    private readonly basket: BasketService,
    private readonly events: EventsService,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
  ) {}

  /** Guests can be added from the draft until the event ends, while it can still be attended. */
  async openEvent(eventId: string): Promise<EventView> {
    const event = await this.events.find(eventId);

    if (CLOSED_STATUSES.has(event.status)) {
      throw new GuestListClosedError(`The event is ${event.status.toLowerCase()}.`);
    }

    if (Date.parse(event.endsAt) <= this.clock.now().getTime()) {
      throw new GuestListClosedError('The event has ended.');
    }

    return event;
  }

  async findOrThrow(eventId: string, id: string): Promise<GuestOrderRecord> {
    const record = isUuid(id) ? await this.guestOrders.find(eventId, id) : null;

    if (!record) {
      throw new GuestNotFoundError();
    }

    return record;
  }

  /** A ticket an organiser may give away, with the pools its places come out of. */
  async guestTicket(eventId: string, ticketTypeId: string): Promise<GuestTicketOption> {
    const ticket = (await this.basket.guestTickets(eventId)).find(({ id }) => id === ticketTypeId);

    if (!ticket || ticket.poolIds.length === 0) {
      throw new GuestTicketNotAllowedError();
    }

    return ticket;
  }

  /** Takes the places, then writes the order and its outbox event, all in the caller's transaction. */
  async insert(
    transaction: Prisma.TransactionClient,
    event: EventView,
    { ticket, quantity, ...guest }: NewGuest,
    extra: InsertArgs,
  ): Promise<string> {
    const { organizationId } = this.tenant;

    await this.holds.takeSold(
      transaction,
      organizationId,
      ticket.poolIds.map((poolId) => ({ poolId, quantity })),
    );

    const orderId = await this.orders.create(transaction, {
      kind: 'GUEST',
      organizationId,
      eventId: event.id,
      checkoutId: null,
      code: newOrderCode(),
      firstName: guest.firstName,
      lastName: guest.lastName,
      email: guest.email,
      guestNote: guest.note,
      sendEmail: extra.sendEmail,
      guestImportId: extra.guestImportId,
      subtotalMinor: 0,
      discountMinor: 0,
      buyerFeeMinor: 0,
      vatMinor: 0,
      totalMinor: 0,
      platformFeeMinor: 0,
      currency: ticket.currency,
      feeMode: event.feeMode,
      vatRateBp: 0,
      pricingVersion: PRICING_VERSION,
      paidAt: this.clock.now(),
      items: [
        {
          ticketTypeId: ticket.id,
          nameSnapshot: ticket.name,
          itemType: 'ADMISSION',
          choiceNames: [],
          poolIds: ticket.poolIds,
          unitPriceMinor: 0,
          quantity,
          discountMinor: 0,
          buyerFeeMinor: 0,
          vatRateBp: 0,
          answers: [],
          attendees: [],
        },
      ],
      answers: [],
    });

    // A guest is added by the team member acting, not placed by the guest.
    await this.orders.recordEvent(transaction, {
      order: { id: orderId, organizationId },
      type: 'GUEST_ADDED',
      data: { quantity: String(quantity) },
    });
    await writeOutboxEvent(transaction, ORDER_PAID_TOPIC, { orderId });

    return orderId;
  }

  /** An order code can clash, very rarely, and then the whole write is tried again. */
  async withCodeRetry<Result>(write: () => Promise<Result>): Promise<Result> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await write();
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === CODE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  /**
   * Straight after the commit, so the door and the attendee list have them at once. The outbox
   * handler issues them too, which changes nothing, if this process stops first.
   */
  async issue(orderIds: readonly string[], eventId: string): Promise<void> {
    for (const orderId of orderIds) {
      const order = await this.orders.find(orderId);

      if (order) {
        await this.issuer.issue(order);
      }
    }

    this.live.publish(
      this.tenant.organizationId,
      { topic: 'orders', eventId },
      { topic: 'inventory', eventId },
      { topic: 'checkin', eventId },
    );
  }
}
