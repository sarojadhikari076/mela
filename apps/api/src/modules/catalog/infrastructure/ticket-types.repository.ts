import { Injectable } from '@nestjs/common';
import type { TicketKind, TicketTypeInput } from '@ticketpulse/contracts';
import { SUPPORTED_CURRENCIES } from '@ticketpulse/contracts';
import { z } from 'zod';

import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';
import {
  TicketTypeEditConflictError,
  TicketTypeNotFoundError,
} from '../domain/ticket-type-errors.js';

const WITH_POOLS = { pools: { select: { poolId: true } } } as const;
const currencySchema = z.enum(SUPPORTED_CURRENCIES);

export type TicketTypeRecord = {
  id: string;
  name: string;
  description: string;
  kind: TicketKind;
  priceMinor: number;
  currency: (typeof SUPPORTED_CURRENCIES)[number];
  poolIds: string[];
  version: number;
};

type TicketTypeRow = Omit<TicketTypeRecord, 'poolIds' | 'currency'> & {
  currency: string;
  pools: { poolId: string }[];
};

function toRecord({ pools, ...row }: TicketTypeRow): TicketTypeRecord {
  const { id, name, description, kind, priceMinor, version } = row;

  return {
    id,
    name,
    description,
    kind,
    priceMinor,
    version,
    currency: currencySchema.parse(row.currency),
    poolIds: pools.map(({ poolId }) => poolId),
  };
}

function detailsOf({ poolIds: _poolIds, ...details }: TicketTypeInput) {
  return details;
}

@Injectable()
export class TicketTypesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  async list(eventId: string): Promise<TicketTypeRecord[]> {
    const rows = await this.prisma.client.ticketType.findMany({
      where: { eventId },
      orderBy: { id: 'asc' },
      include: WITH_POOLS,
    });

    return rows.map(toRecord);
  }

  create(eventId: string, input: TicketTypeInput): Promise<TicketTypeRecord> {
    const { organizationId } = this.tenant;

    return this.prisma.client.$transaction(async (transaction) => {
      const { id } = await transaction.ticketType.create({
        data: { ...detailsOf(input), eventId, organizationId },
      });

      for (const poolId of input.poolIds) {
        await transaction.ticketTypePool.create({
          data: { ticketTypeId: id, poolId, eventId, organizationId },
        });
      }

      return toRecord(
        await transaction.ticketType.findUniqueOrThrow({ where: { id }, include: WITH_POOLS }),
      );
    });
  }

  update(
    id: string,
    eventId: string,
    version: number,
    input: TicketTypeInput,
  ): Promise<TicketTypeRecord> {
    const { organizationId } = this.tenant;

    return this.prisma.client.$transaction(async (transaction) => {
      const { count } = await transaction.ticketType.updateMany({
        where: { id, eventId, version },
        data: { ...detailsOf(input), version: { increment: 1 } },
      });

      if (count === 0) {
        const exists = await transaction.ticketType.findFirst({
          where: { id, eventId },
          select: { id: true },
        });

        throw exists ? new TicketTypeEditConflictError() : new TicketTypeNotFoundError();
      }

      await transaction.ticketTypePool.deleteMany({ where: { ticketTypeId: id } });

      for (const poolId of input.poolIds) {
        await transaction.ticketTypePool.create({
          data: { ticketTypeId: id, poolId, eventId, organizationId },
        });
      }

      return toRecord(
        await transaction.ticketType.findUniqueOrThrow({ where: { id }, include: WITH_POOLS }),
      );
    });
  }
}
