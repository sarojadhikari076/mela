import type { PoolInput, PoolView } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

import {
  PoolCapacityTooLowError,
  PoolEditConflictError,
  PoolNotFoundError,
} from '../domain/pool-errors.js';

const NOT_OVERSOLD_CONSTRAINT = 'pool_not_oversold';

type PoolRow = Omit<PoolView, 'available'>;

/** What other modules need to show stock, including pools that aren't listed as shared. */
export type PoolStock = PoolView & { isDedicated: boolean };

function toView({ id, name, capacity, held, sold, allocated, version }: PoolRow): PoolView {
  return {
    id,
    name,
    capacity,
    held,
    sold,
    allocated,
    available: capacity - held - sold - allocated,
    version,
  };
}

@Injectable()
export class PoolsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
    private readonly system: PrismaService,
  ) {}

  /**
   * Of these pools in an event, those that can sell no more: what's sold and what's set aside for
   * sellers fill them (`pool_not_oversold`), whatever checkouts still hold. Read by the worker
   * after a sale, which has no member to scope it (decision 1016), so the event bounds it.
   */
  full(eventId: string, ids: readonly string[]): Promise<{ id: string; capacity: number }[]> {
    return this.system.$queryRaw<{ id: string; capacity: number }[]>`
      SELECT id, capacity FROM inventory_pool
      WHERE event_id = ${eventId}::uuid
        AND id = ANY(${[...ids]}::uuid[])
        AND sold + allocated >= capacity`;
  }

  async list(eventId: string): Promise<PoolView[]> {
    const rows = await this.prisma.client.inventoryPool.findMany({
      where: { eventId, isDedicated: false },
      orderBy: { id: 'asc' },
    });

    return rows.map(toView);
  }

  async stock(eventIds: string[]): Promise<PoolStock[]> {
    const rows = await this.prisma.client.inventoryPool.findMany({
      where: { eventId: { in: eventIds } },
    });

    return rows.map((row) => ({ ...toView(row), isDedicated: row.isDedicated }));
  }

  async create(eventId: string, input: PoolInput): Promise<PoolView> {
    return toView(
      await this.prisma.client.inventoryPool.create({
        data: { ...input, eventId, organizationId: this.tenant.organizationId },
      }),
    );
  }

  /** The database's oversell constraint decides whether a lower capacity still fits. */
  async update(id: string, eventId: string, version: number, input: PoolInput): Promise<PoolView> {
    const { count } = await this.prisma.client.inventoryPool
      .updateMany({
        where: { id, eventId, version, isDedicated: false },
        data: { ...input, version: { increment: 1 } },
      })
      .catch((error: unknown) => {
        throw String(error).includes(NOT_OVERSOLD_CONSTRAINT)
          ? new PoolCapacityTooLowError()
          : error;
      });

    if (count === 0) {
      const exists = await this.prisma.client.inventoryPool.findFirst({
        where: { id, eventId },
        select: { id: true },
      });

      throw exists ? new PoolEditConflictError() : new PoolNotFoundError();
    }

    return toView(await this.prisma.client.inventoryPool.findUniqueOrThrow({ where: { id } }));
  }

  /** Only shared pools count, so nothing can draw on another ticket's own limit. */
  countInEvent(eventId: string, ids: string[]): Promise<number> {
    return this.prisma.client.inventoryPool.count({
      where: { eventId, id: { in: ids }, isDedicated: false },
    });
  }

  async createDedicated(
    transaction: TenantTransaction,
    eventId: string,
    input: PoolInput,
  ): Promise<string> {
    const { id } = await transaction.inventoryPool.create({
      data: {
        ...input,
        eventId,
        organizationId: this.tenant.organizationId,
        isDedicated: true,
      },
    });

    return id;
  }

  /** Capacity carries over, and sold and held start again at zero. */
  async copyInto(
    transaction: TenantTransaction,
    eventId: string,
    pools: readonly PoolStock[],
  ): Promise<Map<string, string>> {
    const copies = new Map<string, string>();

    for (const { id, name, capacity, isDedicated } of pools) {
      const copy = await transaction.inventoryPool.create({
        data: { name, capacity, isDedicated, eventId, organizationId: this.tenant.organizationId },
      });

      copies.set(id, copy.id);
    }

    return copies;
  }

  async updateDedicated(
    transaction: TenantTransaction,
    id: string,
    input: PoolInput,
  ): Promise<void> {
    await transaction.inventoryPool
      .update({ where: { id, isDedicated: true }, data: input })
      .catch((error: unknown) => {
        throw String(error).includes(NOT_OVERSOLD_CONSTRAINT)
          ? new PoolCapacityTooLowError()
          : error;
      });
  }

  async assertUnused(transaction: TenantTransaction, id: string): Promise<void> {
    const { held, sold, allocated } = await transaction.inventoryPool.findUniqueOrThrow({
      where: { id },
    });

    if (held + sold + allocated > 0) {
      throw new PoolCapacityTooLowError();
    }
  }
}
