import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import type { DoorPoolSale, HoldItem, PoolChange } from '../domain/hold-items.js';
import { InsufficientCapacityError, PoolNotInEventError } from '../domain/pool-errors.js';

/** One transaction's worth of lapsed holds, which `claimDue` locks. */
export const EXPIRY_BATCH_SIZE = 500;

export type ReleasedHold = { checkoutId: string; poolId: string; quantity: number };
export type ExpiredHold = ReleasedHold & { organizationId: string; eventId: string };

/** Returns capacity in pool id order, the same order holds take it. */
async function returnCapacity(
  transaction: Prisma.TransactionClient,
  holds: ReleasedHold[],
): Promise<void> {
  const totals = new Map<string, number>();

  for (const { poolId, quantity } of holds) {
    totals.set(poolId, (totals.get(poolId) ?? 0) + quantity);
  }

  for (const [poolId, quantity] of [...totals].sort(([a], [b]) => (a < b ? -1 : 1))) {
    await transaction.$executeRaw`
      UPDATE inventory_pool SET held = held - ${quantity} WHERE id = ${poolId}::uuid
    `;
  }
}

type TakeHeldArgs = {
  organizationId: string;
  eventId: string;
  poolId: string;
  quantity: number;
};

type NewHold = TakeHeldArgs & { checkoutId: string; expiresAt: Date };

/** Which pool to explain. `eventId` is left out where the caller isn't holding for one event. */
type WhyNotArgs = { organizationId: string; poolId: string; eventId?: string };

/**
 * Atomic SQL rather than the query API, as doc 06 asks for capacity updates. Raw queries skip
 * the tenant client, so each one names the organization itself. The sweeper is the exception:
 * it runs for every tenant.
 *
 * Data access only: `HoldsService` owns the transactions, the `hold.expired` events and the live
 * signals. Every statement that takes capacity keeps doc 07's guard, `held + sold + allocated +
 * wanted <= capacity`, in the same statement as the write; `allocated` is what box office sellers
 * have been set aside (decision 457).
 */
@Injectable()
export class HoldsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Takes held capacity for one pool, or explains why it couldn't. */
  async takeHeld(
    transaction: Prisma.TransactionClient,
    { organizationId, eventId, poolId, quantity }: TakeHeldArgs,
  ): Promise<void> {
    const updated = await transaction.$executeRaw`
      UPDATE inventory_pool
      SET held = held + ${quantity}
      WHERE id = ${poolId}::uuid
        AND event_id = ${eventId}::uuid
        AND organization_id = ${organizationId}::uuid
        AND held + sold + allocated + ${quantity} <= capacity
    `;

    if (updated === 0) {
      throw await this.whyNot(transaction, { organizationId, eventId, poolId });
    }
  }

  /** One statement for a basket's holds, after every pool has been taken from. */
  async insertHolds(transaction: Prisma.TransactionClient, holds: NewHold[]): Promise<void> {
    await transaction.hold.createMany({
      data: holds.map(({ organizationId, eventId, poolId, checkoutId, quantity, expiresAt }) => ({
        organizationId,
        eventId,
        poolId,
        checkoutId,
        quantity,
        expiresAt,
      })),
    });
  }

  /**
   * Changing the status first means a repeat call finds nothing left to give back. Returns the
   * holds it released, which is empty the second time.
   */
  async releaseActive(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    checkoutId: string,
  ): Promise<(ReleasedHold & { eventId: string })[]> {
    const rows = await transaction.$queryRaw<(ReleasedHold & { eventId: string })[]>`
      UPDATE hold
      SET status = 'RELEASED', updated_at = now()
      WHERE checkout_id = ${checkoutId}::uuid
        AND organization_id = ${organizationId}::uuid
        AND status = 'ACTIVE'
      RETURNING checkout_id AS "checkoutId", pool_id AS "poolId", quantity,
        event_id::text AS "eventId"
    `;

    await returnCapacity(transaction, rows);

    return rows;
  }

  async extend(organizationId: string, checkoutId: string, expiresAt: Date): Promise<void> {
    await this.prisma.hold.updateMany({
      where: { organizationId, checkoutId, status: 'ACTIVE' },
      data: { expiresAt },
    });
  }

  /**
   * Inside a purchase's transaction. A hold the sweeper has already released is taken again if the
   * capacity is still there. Otherwise this throws, and the whole purchase rolls back.
   */
  async convert(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    checkoutId: string,
  ): Promise<void> {
    const holds = await transaction.$queryRaw<(ReleasedHold & { status: string })[]>`
      SELECT checkout_id AS "checkoutId", pool_id AS "poolId", quantity, status::text AS status
      FROM hold
      WHERE checkout_id = ${checkoutId}::uuid AND organization_id = ${organizationId}::uuid
      ORDER BY pool_id
      FOR UPDATE
    `;

    // A checkout row is made first and its hold placed after, so a process that stopped between the
    // two leaves a checkout with no holds. Converting that would sell tickets that took no capacity,
    // which only the pool's CHECK would never see, so it is refused here (decision 564).
    if (holds.length === 0) {
      throw new InsufficientCapacityError('This checkout holds no tickets.');
    }

    for (const { poolId, quantity, status } of holds) {
      const updated =
        status === 'ACTIVE'
          ? await transaction.$executeRaw`
              UPDATE inventory_pool SET held = held - ${quantity}, sold = sold + ${quantity}
              WHERE id = ${poolId}::uuid`
          : await transaction.$executeRaw`
              UPDATE inventory_pool SET sold = sold + ${quantity}
              WHERE id = ${poolId}::uuid AND held + sold + allocated + ${quantity} <= capacity`;

      if (updated === 0) {
        throw new InsufficientCapacityError();
      }
    }

    await transaction.hold.updateMany({
      where: { organizationId, checkoutId },
      data: { status: 'CONVERTED' },
    });
  }

  /**
   * Places given away with no checkout, such as to a guest. The same conditional update as a hold,
   * so nothing can be oversold, and every pool takes its share or the caller's transaction fails.
   */
  async takeSold(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    items: readonly HoldItem[],
  ): Promise<void> {
    for (const { poolId, quantity } of items) {
      const updated = await transaction.$executeRaw`
        UPDATE inventory_pool SET sold = sold + ${quantity}
        WHERE id = ${poolId}::uuid
          AND organization_id = ${organizationId}::uuid
          AND held + sold + allocated + ${quantity} <= capacity
      `;

      if (updated === 0) {
        throw await this.whyNot(transaction, { organizationId, poolId });
      }
    }
  }

  /** A sold place going back on sale, in pool id order like everything that takes capacity. */
  async returnSold(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    items: readonly HoldItem[],
  ): Promise<void> {
    for (const { poolId, quantity } of items) {
      await transaction.$executeRaw`
        UPDATE inventory_pool SET sold = sold - ${quantity}
        WHERE id = ${poolId}::uuid AND organization_id = ${organizationId}::uuid
      `;
    }
  }

  /**
   * Changes what box office sellers have set aside (decisions 457 and 459), one pool at a time in
   * the order given. Taking places keeps the guard every hold keeps, so an allocation can't take
   * what online buyers hold or bought; handing them back has `pool_allocated_not_negative`.
   */
  async reallocate(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    pools: readonly PoolChange[],
  ): Promise<void> {
    for (const { poolId, change } of pools) {
      const updated = await transaction.$executeRaw`
        UPDATE inventory_pool SET allocated = allocated + ${change}
        WHERE id = ${poolId}::uuid
          AND organization_id = ${organizationId}::uuid
          AND (${change} < 0 OR held + sold + allocated + ${change} <= capacity)
      `;

      if (updated === 0) {
        throw await this.whyNot(transaction, { organizationId, poolId });
      }
    }
  }

  /**
   * A box office sale (decision 457), one statement per pool: places from sellers' allocations
   * move from `allocated` to `sold`, and the rest come out of open stock under the guard every hold
   * keeps. The caller has already locked the allocations, so whose places they were is settled.
   */
  async sellAtBoxOffice(
    transaction: Prisma.TransactionClient,
    organizationId: string,
    pools: readonly DoorPoolSale[],
  ): Promise<void> {
    for (const { poolId, open, allocated } of pools) {
      const updated = await transaction.$executeRaw`
        UPDATE inventory_pool
        SET sold = sold + ${open + allocated}, allocated = allocated - ${allocated}
        WHERE id = ${poolId}::uuid
          AND organization_id = ${organizationId}::uuid
          AND allocated >= ${allocated}
          AND held + sold + allocated + ${open} <= capacity
      `;

      if (updated === 0) {
        throw await this.whyNot(transaction, { organizationId, poolId });
      }
    }
  }

  /** `SKIP LOCKED` lets sweepers overlap, because each one claims different holds. */
  async claimDue(transaction: Prisma.TransactionClient, now: Date): Promise<ExpiredHold[]> {
    const rows = await transaction.$queryRaw<ExpiredHold[]>`
      UPDATE hold
      SET status = 'EXPIRED', updated_at = now()
      WHERE id IN (
        SELECT id
        FROM hold
        WHERE status = 'ACTIVE' AND expires_at <= ${now}
        ORDER BY expires_at
        LIMIT ${EXPIRY_BATCH_SIZE}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING checkout_id AS "checkoutId", pool_id AS "poolId", quantity,
        organization_id::text AS "organizationId", event_id::text AS "eventId"
    `;

    await returnCapacity(transaction, rows);

    return rows;
  }

  /** Either the pool isn't this event's, or it has run out. The caller gets the difference. */
  private async whyNot(transaction: Prisma.TransactionClient, where: WhyNotArgs): Promise<Error> {
    const { organizationId, poolId, eventId } = where;
    const pool = await transaction.inventoryPool.findFirst({
      where: { id: poolId, organizationId, ...(eventId && { eventId }) },
    });

    return pool
      ? new InsufficientCapacityError(undefined, {
          poolId,
          available: pool.capacity - pool.held - pool.sold - pool.allocated,
        })
      : new PoolNotInEventError();
  }
}
