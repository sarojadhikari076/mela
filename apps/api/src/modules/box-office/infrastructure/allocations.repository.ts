import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import type { SellerAllocation } from '../domain/door-sale.js';

const WITH_NAMES = {
  user: { select: { name: true, email: true } },
  ticketType: { select: { name: true } },
} satisfies Prisma.AllocationInclude;

export type AllocationRecord = Prisma.AllocationGetPayload<{ include: typeof WITH_NAMES }>;

type AllocationKey = {
  organizationId: string;
  eventId: string;
  userId: string;
  ticketTypeId: string;
};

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

  /** Locked for the rest of the transaction, so two managers changing it can't both read it. */
  async lock(
    transaction: Prisma.TransactionClient,
    { organizationId, eventId, userId, ticketTypeId }: AllocationKey,
  ): Promise<{ id: string; quantity: number; sold: number } | null> {
    const [row] = await transaction.$queryRaw<{ id: string; quantity: number; sold: number }[]>`
      SELECT id::text, quantity, sold FROM allocation
      WHERE organization_id = ${organizationId}::uuid AND event_id = ${eventId}::uuid
        AND user_id = ${userId}::uuid AND ticket_type_id = ${ticketTypeId}::uuid
      FOR UPDATE
    `;

    return row ?? null;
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
