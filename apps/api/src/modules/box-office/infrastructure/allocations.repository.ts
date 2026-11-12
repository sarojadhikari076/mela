import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import type { SellerAllocation } from '../domain/door-sale.js';

const WITH_NAMES = {
  user: { select: { name: true, email: true } },
  ticketType: { select: { name: true } },
} satisfies Prisma.AllocationInclude;

export type AllocationRecord = Prisma.AllocationGetPayload<{ include: typeof WITH_NAMES }>;

type SellerKey = { organizationId: string; eventId: string; userId: string };

type AllocationKey = SellerKey & { ticketTypeId: string };

export type LockedAllocation = { id: string; quantity: number; sold: number };

/**
 * Places set aside for sellers (decision 457). Reads go through the tenant client, so an event
 * manager sees only their events' allocations. Writes take the caller's transaction, beside the
 * pool's own update, so the two can never disagree.
 */
@Injectable()
export class AllocationsRepository {
  constructor(private readonly tenantPrisma: TenantPrismaService) {}

  list(eventId: string): Promise<AllocationRecord[]> {
    return this.tenantPrisma.client.allocation.findMany({
      where: { eventId },
      include: WITH_NAMES,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  /** What one seller has been given at one event. */
  forSeller(eventId: string, userId: string): Promise<SellerAllocation[]> {
    return this.tenantPrisma.client.allocation.findMany({
      where: { eventId, userId },
      select: { id: true, ticketTypeId: true, quantity: true, sold: true },
    });
  }

  /**
   * Everything one seller has at one event, by ticket, locked for the rest of the transaction in id
   * order, as a sale locks them, so two managers changing it can't both read it and a sale and a
   * change can't each wait on the other (doc 07, "Box office").
   */
  /** Everyone with tickets set aside anywhere in the organisation: what the sellers limit counts. */
  async sellers(
    client: Pick<Prisma.TransactionClient, 'allocation'>,
    organizationId: string,
  ): Promise<string[]> {
    const rows = await client.allocation.findMany({
      where: { organizationId },
      distinct: ['userId'],
      select: { userId: true },
    });

    return rows.map(({ userId }) => userId);
  }

  async lockSeller(
    transaction: Prisma.TransactionClient,
    { organizationId, eventId, userId }: SellerKey,
  ): Promise<Map<string, LockedAllocation>> {
    const rows = await transaction.$queryRaw<(LockedAllocation & { ticketTypeId: string })[]>`
      SELECT id::text, ticket_type_id::text AS "ticketTypeId", quantity, sold FROM allocation
      WHERE organization_id = ${organizationId}::uuid AND event_id = ${eventId}::uuid
        AND user_id = ${userId}::uuid
      ORDER BY id
      FOR UPDATE
    `;

    return new Map(rows.map(({ ticketTypeId, ...row }) => [ticketTypeId, row]));
  }

  async save(
    transaction: Prisma.TransactionClient,
    key: AllocationKey,
    quantity: number,
  ): Promise<AllocationRecord> {
    const { eventId, userId, ticketTypeId } = key;

    return transaction.allocation.upsert({
      where: { eventId_userId_ticketTypeId: { eventId, userId, ticketTypeId } },
      create: { ...key, quantity },
      update: { quantity },
      include: WITH_NAMES,
    });
  }

  /** An allocation with nothing left and nothing sold, taken off the list. */
  remove(transaction: Prisma.TransactionClient, id: string): Promise<AllocationRecord> {
    return transaction.allocation.delete({ where: { id }, include: WITH_NAMES });
  }

  /** False when it would sell more than was set aside, which `allocation_sold_within` forbids too. */
  async recordSale(
    transaction: Prisma.TransactionClient,
    id: string,
    quantity: number,
  ): Promise<boolean> {
    const updated = await transaction.$executeRaw`
      UPDATE allocation SET sold = sold + ${quantity}, updated_at = now()
      WHERE id = ${id}::uuid AND sold + ${quantity} <= quantity
    `;

    return updated > 0;
  }
}
