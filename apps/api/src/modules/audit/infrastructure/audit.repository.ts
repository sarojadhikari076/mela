import { Injectable } from '@nestjs/common';
import {
  AUDIT_CATEGORY_ACTIONS,
  auditEntrySchema,
  type AuditList,
  type ListAuditQuery,
} from '@ticketpulse/contracts';

import { everyWord, pageWindow, toPage } from '../../../core/http/pagination.js';
import { TenantPrismaService } from '../../../core/tenancy/tenant-prisma.service.js';

const SEARCHED_FIELDS = ['actorName', 'actorEmail', 'targetLabel'] as const;

@Injectable()
export class AuditRepository {
  constructor(private readonly prisma: TenantPrismaService) {}

  async list(query: ListAuditQuery): Promise<AuditList> {
    const { category, q } = query;
    const where = {
      ...(category && { action: { in: [...AUDIT_CATEGORY_ACTIONS[category]] } }),
      AND: everyWord(q, SEARCHED_FIELDS),
    };
    const [rows, total] = await Promise.all([
      this.prisma.client.auditLog.findMany({
        where,
        orderBy: { id: 'desc' },
        ...pageWindow(query),
      }),
      this.prisma.client.auditLog.count({ where }),
    ]);

    return toPage(
      rows.map(({ createdAt, ...row }) =>
        auditEntrySchema.parse({ ...row, at: createdAt.toISOString() }),
      ),
      total,
      query,
    );
  }
}
