import { Injectable } from '@nestjs/common';
import type { Prisma } from '@ticketpulse/db';

import { PrismaService } from '../../../core/database/prisma.service.js';
import { LivePublisher } from '../../../core/live/live.publisher.js';
import { writeOutboxEvent } from '../../../core/outbox/outbox.js';
import type { HoldItem } from '../domain/hold-items.js';
import { HoldAlreadyActiveError } from '../domain/hold-errors.js';
import { InsufficientCapacityError, PoolNotInEventError } from '../domain/pool-errors.js';

const EXPIRY_BATCH_SIZE = 500;
const UNIQUE_VIOLATION = 'P2002';

/** Waiting for a pooled connection is normal in an on-sale rush, so failing fast would be wrong. */
const TRANSACTION_OPTIONS = { maxWait: 30_000, timeout: 30_000 };

type ReleasedHold = { checkoutId: string; poolId: string; quantity: number };
type ExpiredHold = ReleasedHold & { organizationId: string; eventId: string };

function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === UNIQUE_VIOLATION;
}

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

/**
 * Atomic SQL rather than the query API, as doc 06 asks for capacity updates. Raw queries skip
 * the tenant client, so each one names the organization itself. The sweeper is the exception:
 * it runs for every tenant.
 */
@Injectable()
export class HoldsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly live: LivePublisher,
  ) {}

  async place(input: {
    organizationId: string;
    eventId: string;
    checkoutId: string;
    items: HoldItem[];
    expiresAt: Date;
  }): Promise<void> {
    const { organizationId, eventId, checkoutId, items, expiresAt } = input;

    try {
      await this.prisma.$transaction(async (transaction) => {
        for (const { poolId, quantity } of items) {
          const updated = await transaction.$executeRaw`
            UPDATE inventory_pool
            SET held = held + ${quantity}
            WHERE id = ${poolId}::uuid
              AND event_id = ${eventId}::uuid
              AND organization_id = ${organizationId}::uuid
              AND held + sold + ${quantity} <= capacity
          `;

          if (updated === 0) {
            const pool = await transaction.inventoryPool.findFirst({
              where: { id: poolId, eventId, organizationId },
            });

            throw pool
              ? new InsufficientCapacityError(undefined, {
                  poolId,
                  available: pool.capacity - pool.held - pool.sold,
                })
              : new PoolNotInEventError();
          }

          await transaction.hold.create({
            data: { organizationId, eventId, poolId, checkoutId, quantity, expiresAt },
          });
        }
      }, TRANSACTION_OPTIONS);
    } catch (error) {
      throw isUniqueViolation(error) ? new HoldAlreadyActiveError() : error;
    }

    this.live.publish(organizationId, { topic: 'inventory', eventId });
  }

  async release(organizationId: string, checkoutId: string): Promise<void> {
    const released = await this.prisma.$transaction(async (transaction) => {
      // Changing the status first means a repeat call finds nothing left to give back.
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
    }, TRANSACTION_OPTIONS);

    const eventId = released[0]?.eventId;

    if (eventId) {
      this.live.publish(organizationId, { topic: 'inventory', eventId });
    }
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

    for (const { poolId, quantity, status } of holds) {
      const updated =
        status === 'ACTIVE'
          ? await transaction.$executeRaw`
              UPDATE inventory_pool SET held = held - ${quantity}, sold = sold + ${quantity}
              WHERE id = ${poolId}::uuid`
          : await transaction.$executeRaw`
              UPDATE inventory_pool SET sold = sold + ${quantity}
              WHERE id = ${poolId}::uuid AND held + sold + ${quantity} <= capacity`;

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
          AND held + sold + ${quantity} <= capacity
      `;

      if (updated === 0) {
        const pool = await transaction.inventoryPool.findFirst({
          where: { id: poolId, organizationId },
        });

        throw pool
          ? new InsufficientCapacityError(undefined, {
              poolId,
              available: pool.capacity - pool.held - pool.sold,
            })
          : new PoolNotInEventError();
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

  /** `SKIP LOCKED` lets sweepers overlap, because each one claims different holds. */
  async expireDue(now: Date): Promise<number> {
    const expired = await this.prisma.$transaction(async (transaction) => {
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

      for (const checkoutId of new Set(rows.map((hold) => hold.checkoutId))) {
        await writeOutboxEvent(transaction, 'hold.expired', { checkoutId });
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
