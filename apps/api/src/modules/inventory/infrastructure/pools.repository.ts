import { Injectable } from '@nestjs/common';
import type { PoolInput, PoolView } from '@ticketpulse/contracts';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';
import {
  PoolCapacityTooLowError,
  PoolEditConflictError,
  PoolNotFoundError,
} from '../domain/pool-errors.js';

const NOT_OVERSOLD_CONSTRAINT = 'pool_not_oversold';

type PoolRow = Omit<PoolView, 'available'>;

function toView({ id, name, capacity, held, sold, version }: PoolRow): PoolView {
  return { id, name, capacity, held, sold, available: capacity - held - sold, version };
}

@Injectable()
export class PoolsRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  async list(eventId: string): Promise<PoolView[]> {
    const rows = await this.prisma.client.inventoryPool.findMany({
      where: { eventId },
      orderBy: { id: 'asc' },
    });

    return rows.map(toView);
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
        where: { id, eventId, version },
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

  countInEvent(eventId: string, ids: string[]): Promise<number> {
    return this.prisma.client.inventoryPool.count({ where: { eventId, id: { in: ids } } });
  }
}
