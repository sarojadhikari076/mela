import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { drain, TimeBudget } from '#core/queue/batches.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { HoldAlreadyActiveError } from '../domain/hold-errors.js';
import {
  normalizeDoorSaleItems,
  normalizeHoldItems,
  type DoorSaleItem,
  type HoldItem,
} from '../domain/hold-items.js';
import { HOLD_EXPIRED_TOPIC } from '../domain/hold-topics.js';
import { EXPIRY_BATCH_SIZE, HoldsRepository } from '../infrastructure/holds.repository.js';

/** The server enforces this. A countdown in the browser is only a display. */
export const HOLD_DURATION_MS = 15 * 60 * 1_000;
export const PAYMENT_EXTENSION_MS = 10 * 60 * 1_000;

/** Inside the sweep's 30-second interval, so one run is over before the next is due. */
const EXPIRY_BUDGET_MS = 20_000;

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
        const pools = items.map(({ poolId, quantity }) => ({
          organizationId,
          eventId,
          poolId,
          quantity,
        }));

        // One at a time, in pool id order, so two baskets lock the same pools the same way round.
        for (const pool of pools) {
          await this.holds.takeHeld(transaction, pool);
        }

        await this.holds.insertHolds(
          transaction,
          pools.map((pool) => ({ ...pool, checkoutId, expiresAt })),
        );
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

  /** Sets places aside for a box office seller, in pool id order (decision 457). */
  allocate(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    items: readonly HoldItem[],
  ): Promise<void> {
    return this.holds.allocate(transaction, organizationId, normalizeHoldItems(items));
  }

  /** Hands set-aside places back to everyone. */
  unallocate(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    items: readonly HoldItem[],
  ): Promise<void> {
    return this.holds.unallocate(transaction, organizationId, normalizeHoldItems(items));
  }

  /** A box office sale's places, from allocations and open stock, in pool id order. */
  sellAtBoxOffice(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    items: readonly DoorSaleItem[],
  ): Promise<void> {
    return this.holds.sellAtBoxOffice(transaction, organizationId, normalizeDoorSaleItems(items));
  }

  /**
   * Runs for every tenant, from the worker, a batch at a time until none is left or the run's time
   * is up. An on-sale can leave tens of thousands of lapsed holds, and every one is a place
   * nobody can buy until it comes back.
   */
  expireDue(): Promise<number> {
    return drain(() => this.expireBatch(), {
      batchSize: EXPIRY_BATCH_SIZE,
      budget: new TimeBudget(EXPIRY_BUDGET_MS),
    });
  }

  /**
   * The claim, the capacity it gives back and the event that tells checkout and promotions are one
   * transaction, so a crash can't free a place with nobody told. The live signals follow the commit.
   */
  private async expireBatch(): Promise<number> {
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
