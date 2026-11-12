import type { ListPlatformComplaintsQuery, PlatformComplaint } from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';
import { pageWindow } from '#core/http/pagination.js';

export type NewComplaint = Omit<
  Prisma.ComplaintUncheckedCreateInput,
  'id' | 'status' | 'createdAt' | 'replies'
> & { createdAt: Date };

const WITH_REPLIES = { replies: { orderBy: { createdAt: 'asc' } } } as const;

export type ComplaintRow = Prisma.ComplaintGetPayload<{ include: typeof WITH_REPLIES }>;

type Assignee = { id: string; name: string } | null;

/** Buyers' complaints and Mela's replies (decision 501). Writes take the caller's transaction. */
type AddReplyArgs = { complaintId: string; authorId: string; authorName: string; body: string };

@Injectable()
export class ComplaintsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(transaction: Prisma.TransactionClient, data: NewComplaint): Promise<string> {
    return (await transaction.complaint.create({ data, select: { id: true } })).id;
  }

  find(id: string): Promise<ComplaintRow | null> {
    return this.prisma.complaint.findUnique({ where: { id }, include: WITH_REPLIES });
  }

  /** Open first by due date, so what is about to be late is on top; resolved newest first. */
  async list(
    query: ListPlatformComplaintsQuery,
    viewerId: string,
    now: Date,
  ): Promise<{ rows: ComplaintRow[]; total: number }> {
    const where = this.whereOf(query.filter, viewerId, now);
    const [rows, total] = await Promise.all([
      this.prisma.complaint.findMany({
        where,
        include: WITH_REPLIES,
        orderBy: query.filter === 'resolved' ? { resolvedAt: 'desc' } : { dueAt: 'asc' },
        ...pageWindow(query),
      }),
      this.prisma.complaint.count({ where }),
    ]);

    return { rows, total };
  }

  /** How many are still waiting for an answer past their 15 days, for the console's front page. */
  countOverdue(now: Date): Promise<number> {
    return this.prisma.complaint.count({
      where: { status: { not: 'RESOLVED' }, dueAt: { lt: now } },
    });
  }

  async assign(transaction: Prisma.TransactionClient, id: string, to: Assignee): Promise<void> {
    await transaction.complaint.update({
      where: { id },
      data: { assigneeId: to?.id ?? null, assigneeName: to?.name ?? null },
    });
  }

  async addReply(transaction: Prisma.TransactionClient, data: AddReplyArgs): Promise<string> {
    const { id } = await transaction.complaintReply.create({ data, select: { id: true } });

    // The first answer moves it on; a later one, or one after it's resolved, leaves it be.
    await transaction.complaint.updateMany({
      where: { id: data.complaintId, status: 'OPEN' },
      data: { status: 'ANSWERED' },
    });

    return id;
  }

  /** False when it was already resolved, so resolving twice changes nothing. */
  async resolve(transaction: Prisma.TransactionClient, id: string, at: Date): Promise<boolean> {
    const { count } = await transaction.complaint.updateMany({
      where: { id, status: { not: 'RESOLVED' } },
      data: { status: 'RESOLVED', resolvedAt: at },
    });

    return count > 0;
  }

  /** The organisation an order code names, so staff see who a complaint is about. */
  async organizationNames(ids: string[]): Promise<Map<string, string>> {
    const rows = await this.prisma.organization.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });

    return new Map(rows.map(({ id, name }) => [id, name]));
  }

  private whereOf(
    filter: ListPlatformComplaintsQuery['filter'],
    viewerId: string,
    now: Date,
  ): Prisma.ComplaintWhereInput {
    switch (filter) {
      case 'resolved':
        return { status: 'RESOLVED' };
      case 'overdue':
        return { status: { not: 'RESOLVED' }, dueAt: { lt: now } };
      case 'mine':
        return { status: { not: 'RESOLVED' }, assigneeId: viewerId };
      default:
        return { status: { not: 'RESOLVED' } };
    }
  }
}

export function toPlatformComplaint(
  row: ComplaintRow,
  organizationName: string | null,
  now: Date,
): PlatformComplaint {
  return {
    id: row.id,
    reference: row.reference,
    name: row.name,
    email: row.email,
    category: row.category as PlatformComplaint['category'],
    status: row.status,
    orderCode: row.orderCode,
    organizationName,
    assigneeName: row.assigneeName,
    dueAt: row.dueAt.toISOString(),
    isOverdue: row.status !== 'RESOLVED' && row.dueAt < now,
    createdAt: row.createdAt.toISOString(),
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
  };
}
