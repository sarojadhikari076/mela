import {
  AUDIT_CATEGORY_ACTIONS,
  auditEntrySchema,
  type AuditList,
  type ListAuditQuery,
} from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { keysetPage, NEWEST_FIRST, seekPage, TOTAL_CAP, withSeek } from '#core/http/keyset.js';
import { everyWord } from '#core/http/pagination.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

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
    const seek = seekPage(query, NEWEST_FIRST);
    const [rows, counted] = await Promise.all([
      this.prisma.client.auditLog.findMany({
        where: withSeek(where, seek),
        orderBy: { id: 'desc' },
        skip: seek.skip,
        take: seek.take,
      }),
      this.prisma.client.auditLog.count({ where, take: TOTAL_CAP + 1 }),
    ]);

    return keysetPage(
      rows.map(({ createdAt, ...row }) =>
        auditEntrySchema.parse({ ...row, at: createdAt.toISOString() }),
      ),
      rows,
      counted,
      query,
      NEWEST_FIRST,
    );
  }
}
