import { Injectable } from '@nestjs/common';

import { AuditLog } from '../../../core/audit/audit-log.js';
import { TenantContext } from '../../../core/tenancy/tenant-context.js';
import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';

type GateFields = { name: string; ticketTypeIds: string[] };
type EventLabel = { id: string; name: string };

type ArchiveArgs = { id: string; name: string };

/** Through the tenant client, so door staff only ever reach their own events' gates. */
@Injectable()
export class GatesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly audit: AuditLog,
    private readonly tenant: TenantContext,
  ) {}

  list(eventId: string, includeArchived = false) {
    return this.prisma.client.gate.findMany({
      where: { eventId, ...(!includeArchived && { archivedAt: null }) },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }

  find(eventId: string, id: string) {
    return this.prisma.client.gate.findFirst({ where: { eventId, id } });
  }

  create(event: EventLabel, fields: GateFields, position: number) {
    return this.prisma.client.$transaction(async (transaction) => {
      const gate = await transaction.gate.create({
        data: {
          organizationId: this.tenant.organizationId,
          eventId: event.id,
          ...fields,
          position,
        },
      });

      await this.audit.record(transaction, {
        organizationId: gate.organizationId,
        action: 'GATE_CREATED',
        targetId: event.id,
        targetLabel: event.name,
        after: { name: gate.name },
      });

      return gate;
    });
  }

  async update(event: EventLabel, id: string, fields: GateFields): Promise<void> {
    await this.prisma.client.$transaction(async (transaction) => {
      await transaction.gate.update({ where: { id }, data: fields });
      await this.audit.record(transaction, {
        organizationId: this.tenant.organizationId,
        action: 'GATE_CHANGED',
        targetId: event.id,
        targetLabel: event.name,
        after: { name: fields.name },
      });
    });
  }

  async archive(event: EventLabel, gate: ArchiveArgs, now: Date): Promise<void> {
    await this.prisma.client.$transaction(async (transaction) => {
      await transaction.gate.update({ where: { id: gate.id }, data: { archivedAt: now } });
      await this.audit.record(transaction, {
        organizationId: this.tenant.organizationId,
        action: 'GATE_ARCHIVED',
        targetId: event.id,
        targetLabel: event.name,
        before: { name: gate.name },
      });
    });
  }
}
