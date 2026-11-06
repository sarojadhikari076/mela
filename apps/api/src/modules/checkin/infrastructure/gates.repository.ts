import { Injectable } from '@nestjs/common';

import { TenantContext } from '#core/tenancy/tenant-context.js';
import {
  TenantPrismaService,
  type TenantTransaction,
} from '#core/tenancy/tenant-prisma.service.js';

export type GateFields = { name: string; ticketTypeIds: string[] };

/**
 * Through the tenant client, so door staff only ever reach their own events' gates.
 *
 * Data access only: the writes take the caller's transaction, because each one is recorded in the
 * audit log and that entry has to be written with the change (doc 09). `GatesService` owns the
 * transaction and both halves of it.
 */
@Injectable()
export class GatesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /** The transaction every write here runs in, which the audit entry joins. */
  inTransaction<Result>(
    work: (transaction: TenantTransaction) => Promise<Result>,
  ): Promise<Result> {
    return this.prisma.client.$transaction(work);
  }

  list(eventId: string, includeArchived = false) {
    return this.prisma.client.gate.findMany({
      where: { eventId, ...(!includeArchived && { archivedAt: null }) },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  find(eventId: string, id: string) {
    return this.prisma.client.gate.findFirst({ where: { eventId, id } });
  }

  create(transaction: TenantTransaction, eventId: string, fields: GateFields, position: number) {
    return transaction.gate.create({
      data: {
        organizationId: this.tenant.organizationId,
        eventId,
        ...fields,
        position,
      },
    });
  }

  async update(transaction: TenantTransaction, id: string, fields: GateFields): Promise<void> {
    await transaction.gate.update({ where: { id }, data: fields });
  }

  async archive(transaction: TenantTransaction, id: string, now: Date): Promise<void> {
    await transaction.gate.update({ where: { id }, data: { archivedAt: now } });
  }
}
