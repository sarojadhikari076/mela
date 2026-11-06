import { Injectable } from '@nestjs/common';
import type {
  IssueKind,
  IssuePriority,
  IssueSource,
  IssueStatus,
  ListIssuesQuery,
} from '@ticketpulse/contracts';
import type { Prisma } from '@ticketpulse/db';

import { PrismaService } from '#core/database/prisma.service.js';
import { pageWindow } from '#core/http/pagination.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { TenantPrismaService } from '#core/tenancy/tenant-prisma.service.js';

import { newIssueReference } from '../domain/issue-access.js';

const ACTIVE: IssueStatus[] = ['OPEN', 'IN_PROGRESS'];

const WITH_THREAD = {
  event: { select: { name: true, slug: true } },
  order: { select: { code: true } },
  related: { select: { id: true, reference: true, kind: true, summary: true } },
  messages: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.IssueInclude;

export type IssueRecord = Prisma.IssueGetPayload<{ include: typeof WITH_THREAD }>;

export type NewIssue = {
  organizationId: string;
  eventId: string;
  orderId: string | null;
  kind: IssueKind;
  priority: IssuePriority;
  source: IssueSource;
  summary: string;
  details: string;
  item: string;
  location: string;
  happenedWhen: string;
  reporterName: string;
  reporterEmail: string;
  reporterPhone: string;
};

export type IssueChange = {
  status?: IssueStatus;
  priority?: IssuePriority;
  assigneeId?: string | null;
  assigneeName?: string;
  relatedIssueId?: string | null;
  needsReply?: boolean;
  resolvedAt?: Date | null;
  linkVersion?: number;
};

export type NewMessage = {
  authorType: 'REPORTER' | 'STAFF' | 'SYSTEM';
  authorId: string | null;
  authorName: string;
  body: string;
  isInternal: boolean;
};

export type ReporterUpdate = {
  issueId: string;
  update: 'REPLY' | 'RESOLVED' | 'CLOSED';
  messageId: string | null;
};

/** Enough of a new report to reply about it, which is all its caller needs. */
export type CreatedIssue = { id: string; reference: string };

type AddMessagesArgs = {
  organizationId: string;
  eventId: string;
  issueId: string;
  messages: NewMessage[];
};

type ReporterMessageArgs = {
  id: string;
  organizationId: string;
  eventId: string;
  status: IssueStatus;
  messages: NewMessage[];
};

type RelinkArgs = {
  organizationId: string;
  id: string;
  before: string | null;
  after: string | null;
};

type ChangeArgs = {
  id: string;
  version: number | null;
  change: IssueChange;
  /** A report to link to, or null to unlink. Undefined leaves the link alone. */
  link?: string | null;
  messages: NewMessage[];
};

/**
 * Reads go through the tenant client, which limits door staff to their events. Writes take their
 * caller's transaction and filter by organisation by hand, because the thread and the outbox row
 * an issue change queues have to be saved or lost together.
 */
@Injectable()
export class IssuesRepository {
  constructor(
    private readonly prisma: TenantPrismaService,
    private readonly database: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  find(id: string): Promise<IssueRecord | null> {
    return this.prisma.client.issue.findFirst({ where: { id }, include: WITH_THREAD });
  }

  /** For the reporter, before anyone knows which organisation it belongs to. */
  findByReference(reference: string) {
    return this.database.issue.findUnique({
      where: { reference },
      include: {
        ...WITH_THREAD,
        event: { select: { name: true, slug: true, organization: { select: { name: true } } } },
      },
    });
  }

  /** For the worker, which emails on behalf of whichever organisation it is. */
  findForEmail(id: string) {
    return this.database.issue.findUnique({
      where: { id },
      include: {
        event: { select: { name: true, organization: { select: { name: true } } } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
  }

  async list(query: ListIssuesQuery) {
    const { q, eventId, status, kind, priority, needsReply } = query;
    const words = q?.split(/\s+/).filter(Boolean) ?? [];
    const where: Prisma.IssueWhereInput = {
      ...(eventId && { eventId }),
      ...(status === 'ACTIVE' ? { status: { in: ACTIVE } } : status !== 'ALL' && { status }),
      ...(kind && { kind }),
      ...(priority && { priority }),
      ...(needsReply !== undefined && { needsReply }),
      AND: words.map((word) => ({
        OR: [
          { reference: { contains: word, mode: 'insensitive' as const } },
          { summary: { contains: word, mode: 'insensitive' as const } },
          { item: { contains: word, mode: 'insensitive' as const } },
          { reporterName: { contains: word, mode: 'insensitive' as const } },
          { reporterEmail: { contains: word, mode: 'insensitive' as const } },
        ],
      })),
    };
    const { skip, take } = pageWindow(query);
    const [rows, total] = await Promise.all([
      this.prisma.client.issue.findMany({
        where,
        include: { event: { select: { name: true } } },
        // Urgent first, then whatever moved last, so the busiest thing is at the top.
        orderBy: [{ priority: 'desc' }, { [query.sort]: query.dir }, { id: 'desc' }],
        skip,
        take,
      }),
      this.prisma.client.issue.count({ where }),
    ]);

    return { rows, total };
  }

  async counts(eventId: string | undefined) {
    const event = eventId ? { eventId } : {};
    const [active, open, urgent, needsReply] = await Promise.all([
      this.prisma.client.issue.count({ where: { ...event, status: { in: ACTIVE } } }),
      this.prisma.client.issue.count({ where: { ...event, status: 'OPEN' } }),
      this.prisma.client.issue.count({
        where: { ...event, status: { in: ACTIVE }, priority: 'URGENT' },
      }),
      this.prisma.client.issue.count({
        where: { ...event, status: { in: ACTIVE }, needsReply: true },
      }),
    ]);

    return { active, open, urgent, needsReply };
  }

  /**
   * The report and the thread it opens with. A reference that's taken raises a unique violation,
   * which the caller answers by drawing another one.
   */
  async create(
    transaction: Prisma.TransactionClient,
    issue: NewIssue,
    messages: NewMessage[],
  ): Promise<CreatedIssue> {
    const created = await transaction.issue.create({
      data: {
        ...issue,
        reference: newIssueReference(),
        needsReply: issue.source !== 'STAFF',
      },
      select: { id: true, reference: true },
    });

    await this.addMessages(transaction, {
      organizationId: issue.organizationId,
      eventId: issue.eventId,
      issueId: created.id,
      messages,
    });

    return created;
  }

  /**
   * The version check and the write are one statement, so two people triaging at once can't both
   * win. A link to another report changes both sides in the same transaction. Returns the ids of
   * the messages it added, or null when someone else got there first.
   */
  async change(
    transaction: Prisma.TransactionClient,
    { id, version, change, link, messages }: ChangeArgs,
  ): Promise<string[] | null> {
    const { organizationId, eventScope } = this.tenant;
    const current = await transaction.issue.findFirst({
      where: { id, organizationId, ...(eventScope && { eventId: { in: [...eventScope] } }) },
      select: { eventId: true, relatedIssueId: true },
    });

    if (!current) {
      return null;
    }

    const { count } = await transaction.issue.updateMany({
      where: { id, organizationId, ...(version !== null && { version }) },
      data: {
        ...change,
        ...(link !== undefined && { relatedIssueId: link }),
        version: { increment: 1 },
        lastActivityAt: new Date(),
      },
    });

    if (count === 0) {
      return null;
    }

    if (link !== undefined && link !== current.relatedIssueId) {
      await this.relink(transaction, {
        organizationId,
        id,
        before: current.relatedIssueId,
        after: link,
      });
    }

    return this.addMessages(transaction, {
      organizationId,
      eventId: current.eventId,
      issueId: id,
      messages,
    });
  }

  /** Links point both ways, so whatever either side pointed at before lets go. */
  private async relink(
    transaction: Prisma.TransactionClient,
    { organizationId, id, before, after }: RelinkArgs,
  ): Promise<void> {
    const loose = { relatedIssueId: null, version: { increment: 1 } };

    if (before) {
      await transaction.issue.updateMany({ where: { id: before, organizationId }, data: loose });
    }

    if (after) {
      await transaction.issue.updateMany({
        where: { relatedIssueId: after, organizationId, NOT: { id } },
        data: loose,
      });
      await transaction.issue.updateMany({
        where: { id: after, organizationId },
        data: { relatedIssueId: id, version: { increment: 1 }, lastActivityAt: new Date() },
      });
    }
  }

  /** The reporter's own reply, which the tenant isn't known for until the link is checked. */
  async addReporterMessage(
    transaction: Prisma.TransactionClient,
    { id, organizationId, eventId, status, messages }: ReporterMessageArgs,
  ): Promise<void> {
    await transaction.issue.update({
      where: { id },
      data: {
        status,
        ...(status !== 'RESOLVED' && { resolvedAt: null }),
        needsReply: true,
        version: { increment: 1 },
        lastActivityAt: new Date(),
      },
    });
    await this.addMessages(transaction, { organizationId, eventId, issueId: id, messages });
  }

  private async addMessages(
    transaction: Prisma.TransactionClient,
    { organizationId, eventId, issueId, messages }: AddMessagesArgs,
  ): Promise<string[]> {
    const ids: string[] = [];

    // One at a time, so they keep their order in the thread.
    for (const message of messages) {
      const { id } = await transaction.issueMessage.create({
        data: { ...message, organizationId, eventId, issueId },
        select: { id: true },
      });

      ids.push(id);
    }

    return ids;
  }
}
