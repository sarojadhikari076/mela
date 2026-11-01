import { Injectable } from '@nestjs/common';
import {
  AUDIT_CATEGORY_ACTIONS,
  auditEntrySchema,
  type AuditList,
  type ListAuditQuery,
} from '@ticketpulse/contracts';

import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';

@Injectable()
export class AuditRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  async list({ limit, cursor, category }: ListAuditQuery): Promise<AuditList> {
    const rows = await this.prisma.client.auditLog.findMany({
      ...(category && { where: { action: { in: [...AUDIT_CATEGORY_ACTIONS[category]] } } }),
      orderBy: { id: 'desc' },
      take: limit + 1,
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    const page = rows.slice(0, limit);

    return {
      items: page.map(({ createdAt, ...row }) =>
        auditEntrySchema.parse({ ...row, at: createdAt.toISOString() }),
      ),
      nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
    };
  }
}
