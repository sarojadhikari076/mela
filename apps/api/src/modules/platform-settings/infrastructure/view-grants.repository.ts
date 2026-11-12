import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

/** The most pages one view keeps, so a long session can't grow the row without end. */
const MAX_VIEWED_PATHS = 200;

export type ViewGrantRow = {
  id: string;
  staffUserId: string;
  organizationId: string;
  expiresAt: Date;
  viewedPaths: string[];
};

type NewGrant = { staffUserId: string; organizationId: string; reason: string; expiresAt: Date };

const GRANT = {
  id: true,
  staffUserId: true,
  organizationId: true,
  expiresAt: true,
  viewedPaths: true,
} as const;

/** Staff views of an organisation (decision 499). Writes take the caller's transaction. */
@Injectable()
export class ViewGrantsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The person's open view that hasn't run out, if any. */
  open(staffUserId: string, now: Date): Promise<ViewGrantRow | null> {
    return this.prisma.platformViewGrant.findFirst({
      where: { staffUserId, endedAt: null, expiresAt: { gt: now } },
      select: GRANT,
    });
  }

  /** The person's open view, run out or not, which ending one closes. */
  unended(
    transaction: Prisma.TransactionClient,
    staffUserId: string,
  ): Promise<ViewGrantRow | null> {
    return transaction.platformViewGrant.findFirst({
      where: { staffUserId, endedAt: null },
      select: GRANT,
    });
  }

  async start(transaction: Prisma.TransactionClient, data: NewGrant): Promise<void> {
    await transaction.platformViewGrant.create({ data });
  }

  async end(transaction: Prisma.TransactionClient, id: string, at: Date): Promise<void> {
    await transaction.platformViewGrant.update({ where: { id }, data: { endedAt: at } });
  }

  /** Adds a page the first time it is opened. One statement, which can't race another. */
  async noteViewed(id: string, path: string): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "platform_view_grant"
      SET "viewed_paths" = array_append("viewed_paths", ${path})
      WHERE "id" = ${id}::uuid
        AND NOT (${path} = ANY("viewed_paths"))
        AND cardinality("viewed_paths") < ${MAX_VIEWED_PATHS}`;
  }
}
