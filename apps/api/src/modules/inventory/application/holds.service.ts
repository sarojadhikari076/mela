import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { HoldAlreadyActiveError } from '../domain/hold-errors.js';
import { normalizeHoldItems, type HoldItem } from '../domain/hold-items.js';
import { HOLD_EXPIRED_TOPIC } from '../domain/hold-topics.js';
import { HoldsRepository } from '../infrastructure/holds.repository.js';

/** The server enforces this. A countdown in the browser is only a display. */
export const HOLD_DURATION_MS = 15 * 60 * 1_000;
export const PAYMENT_EXTENSION_MS = 10 * 60 * 1_000;

/** Waiting for a pooled connection is normal in an on-sale rush, so failing fast would be wrong. */
const TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 30_000 };

type PlaceArgs = {
  eventId: string;
  checkoutId: string;
  items: readonly HoldItem[];
};

/** A promise that capacity is reserved for a checkout. See docs/07-critical-flows.md. */
@Injectable()
export class HoldsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly holds: HoldsRepository,
    private readonly tenant: TenantContext,
    private readonly clock: Clock,
    private readonly live: LivePublisher,
  ) {}

  /** Every pool in the basket is held, or none are. */
  async place({ eventId, checkoutId, items: wanted }: PlaceArgs): Promise<{ expiresAt: Date }> {
    const { organizationId } = this.tenant;
    const items = normalizeHoldItems(wanted);
    const expiresAt = new Date(this.clock.now().getTime() + HOLD_DURATION_MS);

    try {
      await this.prisma.$transaction(async (transaction) => {
        for (const { poolId, quantity } of items) {
          const pool = { organizationId, eventId, poolId, quantity };

          await this.holds.takeHeld(transaction, pool);
          await this.holds.insertHold(transaction, { ...pool, checkoutId, expiresAt });
        }
      }, TRANSACTION_OPTIONS);
    } catch (error) {
      // A partial-unique index allows one active hold per checkout and pool.
      throw isUniqueViolation(error) ? new HoldAlreadyActiveError() : error;
    }

    this.live.publish(organizationId, { topic: 'inventory', eventId });

    return { expiresAt };
  }

  /** Repeating it gives nothing back twice, because the second call finds no active hold. */
  async release(checkoutId: string): Promise<void> {
    const { organizationId } = this.tenant;
    const released = await this.prisma.$transaction(
      (transaction) => this.holds.releaseActive(transaction, organizationId, checkoutId),
      TRANSACTION_OPTIONS,
    );
    const eventId = released[0]?.eventId;

    if (eventId) {
      this.live.publish(organizationId, { topic: 'inventory', eventId });
    }
  }

  /** Doc 07: starting payment extends a hold once. */
  async extend(checkoutId: string, expiresAt: Date): Promise<void> {
    await this.holds.extend(this.tenant.organizationId, checkoutId, expiresAt);
  }

  convert(transaction: Prisma.TransactionClient, checkoutId: string): Promise<void> {
    return this.holds.convert(transaction, this.tenant.organizationId, checkoutId);
  }

  /** Doc 07: capacity only comes back when the organiser chooses to sell it again. */
  returnSold(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    items: readonly HoldItem[],
  ): Promise<void> {
    return this.holds.returnSold(transaction, organizationId, normalizeHoldItems(items));
  }

  /** Inside the caller's transaction, in pool id order like everything that takes capacity. */
  takeSold(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    items: readonly HoldItem[],
  ): Promise<void> {
    return this.holds.takeSold(transaction, organizationId, normalizeHoldItems(items));
  }

  /**
   * Runs for every tenant, from the worker. The claim, the capacity it gives back and the event
   * that tells checkout and promotions are one transaction, so a crash can't free a place with
   * nobody told. The live signals follow the commit.
   */
  async expireDue(): Promise<number> {
    const expired = await this.prisma.$transaction(async (transaction) => {
      const rows = await this.holds.claimDue(transaction, this.clock.now());

      for (const checkoutId of new Set(rows.map((hold) => hold.checkoutId))) {
        await writeOutboxEvent(transaction, HOLD_EXPIRED_TOPIC, { checkoutId });
      }

      return rows;
    }, TRANSACTION_OPTIONS);
    // One signal per event, however many holds it lost.
    const events = new Map(expired.map((hold) => [hold.eventId, hold.organizationId]));

    for (const [eventId, organizationId] of events) {
      this.live.publish(organizationId, { topic: 'inventory', eventId });
    }

    return expired.length;
  }
}
